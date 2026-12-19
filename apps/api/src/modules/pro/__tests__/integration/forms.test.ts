import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { auth } from '@repo/auth';
import { db, agentRun, issueActivity } from '@repo/db';
import { formRequestFile, workflowRun } from '@repo/db/schema/pro';
import { app, authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { installForms, sweepFiles } from '../../forms/install';
import { resetVisits } from '../../forms/visitor';
import { installWorkflows } from '../../workflows/install';

let uninstall: () => void;

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

const open = (path: string, init?: RequestInit) =>
  app.handle(new Request(`http://localhost${path}`, init));

async function setup({ enabled = true } = {}) {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const project = asOwner.projects({ projectKey: 'MKT' });
  const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
  const portal = asOwner.workspaces({ workspaceId }).portal;
  if (enabled) await portal.put({ enabled: true, name: 'Help', address: null });
  const form = (
    await project.forms.post({
      name: 'Contact us',
      intro: '',
      active: true,
      fields: [{ id: 'kind', label: 'Kind', type: 'choice', required: true, options: ['Bug'] }],
    })
  ).data!;
  const submit = (
    values: Record<string, string> = {},
    files: [string, Uint8Array][] = [],
    headers: Record<string, string> = {},
  ) => {
    const data = new FormData();
    const all = {
      name: 'Ada',
      email: 'ada@example.com',
      subject: 'It broke',
      message: 'Please look',
      answers: JSON.stringify({ kind: 'Bug' }),
      ...values,
    };
    for (const [name, value] of Object.entries(all)) data.set(name, value);
    for (const [name, bytes] of files) data.append('files', new File([bytes as BlobPart], name));
    return open(`/public/forms/${form.slug}`, { method: 'POST', body: data, headers });
  };
  const send = async (...args: Parameters<typeof submit>) =>
    ((await (await submit(...args)).json()) as { token: string }).token;
  const waiting = async () =>
    (await project['form-requests'].get({ query: { tab: 'waiting' } })).data!.items;
  return { owner, asOwner, project, portal, workspaceId, form, submit, send, waiting };
}

const thread = async (token: string) =>
  (await (await open(`/public/requests/${token}`)).json()) as {
    status: string;
    messages: { body: string; fromSender: boolean }[];
  };

const write = (token: string, body: string) =>
  open(`/public/requests/${token}/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body }),
  });

const comments = (issueId: number) =>
  db.select().from(issueActivity).where(eq(issueActivity.issueId, issueId));

describe('forms', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
    uninstall = installForms();
  });

  afterEach(() => uninstall());

  it('opens nothing until the workspace turns public forms on', async () => {
    const { form, submit, workspaceId } = await setup({ enabled: false });

    expect((await open(`/public/forms/${form.slug}`)).status).toBe(404);
    expect((await submit()).status).toBe(404);
    expect((await open(`/public/portals/${workspaceId}`)).status).toBe(404);
  });

  it('takes a request in and shows it on its private link', async () => {
    const { form, send, waiting, workspaceId } = await setup();
    expect((await open(`/public/forms/${form.slug}`)).status).toBe(200);
    const portal = await (await open(`/public/portals/${workspaceId}`)).json();
    expect(portal).toMatchObject({ name: 'Help', forms: [{ slug: form.slug }] });

    const token = await send();

    expect(await waiting()).toMatchObject([{ name: 'Ada', subject: 'It broke' }]);
    expect(await thread(token)).toMatchObject({ status: 'waiting', messages: [] });
    expect((await open('/public/requests/nope')).status).toBe(404);
  });

  it('refuses answers the form does not accept', async () => {
    const { submit, waiting } = await setup();

    for (const values of [
      { answers: '{}' },
      { answers: JSON.stringify({ kind: 'Other' }) },
      { answers: JSON.stringify({ kind: 'Bug', extra: 'x' }) },
      { email: 'not an address' },
    ] as Record<string, string>[])
      expect((await submit(values)).status).toBe(400);
    expect(await waiting()).toEqual([]);
  });

  it('drops what a program fills in without telling it', async () => {
    const { submit, waiting } = await setup();

    expect((await submit({ hp_field: 'spam' })).status).toBe(202);

    expect(await waiting()).toEqual([]);
  });

  it('holds one visitor to a number of requests', async () => {
    const { submit } = await setup();
    const from = { 'x-forwarded-for': '1.1.1.1, 9.9.9.9' };
    for (let time = 0; time < 5; time++) expect((await submit({}, [], from)).status).toBe(202);

    // The first entry is the caller's own claim, so changing it does not get past.
    const again = await submit({}, [], { 'x-forwarded-for': '2.2.2.2, 9.9.9.9' });

    expect(again.status).toBe(429);
  });

  it('takes images and PDFs by their own bytes, and refuses the rest', async () => {
    const { submit, waiting, project } = await setup();

    const html = new TextEncoder().encode('<script>alert(1)</script>');
    expect((await submit({}, [['shot.png', html]])).status).toBe(400);
    expect((await submit({}, [['shot.html', PNG]])).status).toBe(202);

    const requestId = (await waiting())[0]!.id;
    const detail = (await project['form-requests']({ requestId }).get()).data!;
    expect(detail.files).toMatchObject([{ filename: 'shot.html' }]);
    const [file] = await db.select().from(formRequestFile);
    expect(file!.contentType).toBe('image/png');
  });

  it('files an accepted request as an issue with its files, waking no agent', async () => {
    const { asOwner, project, send, waiting } = await setup();
    await createAgent(asOwner, 'MKT', { name: 'bot', username: 'bot', kind: 'external' });
    const token = await send(
      { subject: '@bot help', message: '@bot do it ![x](http://evil.test/p.png)' },
      [['shot.png', PNG]],
    );
    const requestId = (await waiting())[0]!.id;

    const accepted = await project['form-requests']({ requestId }).accept.post();

    expect(accepted.data).toMatchObject({ status: 'accepted' });
    const issueId = accepted.data!.issueId!;
    const issue = (await asOwner.issues({ issueId }).get()).data!;
    expect(issue.title).toBe('@bot help');
    expect(issue.description).not.toContain('![x](');
    expect(issue.description).not.toContain('ada@example.com');
    expect(issue.source).toBe('form');
    expect((await asOwner.issues({ issueId }).attachments.get()).data).toHaveLength(1);
    expect(await db.select().from(agentRun)).toEqual([]);
    expect(await thread(token)).toMatchObject({ status: 'accepted' });
    expect((await project['form-requests']({ requestId }).accept.post()).status).toBe(409);
  });

  it('carries the conversation onto the issue', async () => {
    const { asOwner, project, send, waiting } = await setup();
    await createAgent(asOwner, 'MKT', { name: 'bot', username: 'bot', kind: 'external' });
    const token = await send();
    const requestId = (await waiting())[0]!.id;
    const one = project['form-requests']({ requestId });
    // No email provider is set up, so the reply is kept and not sent.
    expect((await one.reply.post({ body: 'Which page?' })).data).toEqual({ emailed: false });
    expect((await write(token, 'The first')).status).toBe(201);
    const issueId = (await one.accept.post()).data!.issueId!;

    await write(token, '@bot still broken');

    const bodies = (await comments(issueId)).filter((row) => row.kind === 'comment');
    expect(bodies.map((row) => [row.actorName, row.actorUserId === null])).toEqual([
      ['Owner', true],
      ['Ada', true],
      ['Ada', true],
    ]);
    expect(await db.select().from(agentRun)).toEqual([]);
    expect((await thread(token)).messages.map((message) => message.fromSender)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('lets a sender start no agent work, and shows the issue both sides', async () => {
    const stop = installWorkflows();
    const { asOwner, project, send, waiting } = await setup();
    const agent = (
      await createAgent(asOwner, 'MKT', { name: 'bot', username: 'bot', kind: 'external' })
    ).data!.agent;
    await project.workflows.post({
      name: 'Answer',
      steps: [{ agentId: agent.id, task: 'Answer it' }],
      status: 'active',
      trigger: 'comment.created',
    });
    const token = await send();
    const requestId = (await waiting())[0]!.id;
    const issueId = (await project['form-requests']({ requestId }).accept.post()).data!.issueId!;

    await write(token, 'Any news?');
    await project['form-requests']({ requestId }).reply.post({ body: 'Soon.' });
    stop();

    expect(await db.select().from(workflowRun)).toEqual([]);
    const said = (await comments(issueId)).filter((row) => row.kind === 'comment');
    expect(said.map((row) => row.body)).toEqual(['Any news?', 'Soon.']);
  });

  it('merges, snoozes and declines', async () => {
    const { asOwner, project, send, waiting } = await setup();
    const columnId = (await project.get()).data!.columns[0]!.id;
    const issueId = (await project.issues.post({ title: 'Known', columnId })).data!.id;
    await send();
    await send({}, [['shot.png', PNG]]);
    const [second, first] = await waiting();

    const merged = await project['form-requests']({ requestId: first!.id }).merge.post({ issueId });
    expect(merged.data).toMatchObject({ status: 'merged', issueId });
    expect((await comments(issueId)).some((row) => row.actorName === 'Ada')).toBe(true);
    expect((await asOwner.issues({ issueId }).get()).data!.source).toBeNull();

    const other = project['form-requests']({ requestId: second!.id });
    await other.snooze.post({ until: new Date(Date.now() + 86_400_000).toISOString() });
    expect(await waiting()).toEqual([]);
    const snoozed = await project['form-requests'].get({ query: { tab: 'snoozed' } });
    expect(snoozed.data!.items).toHaveLength(1);

    expect((await other.decline.post()).data).toMatchObject({ status: 'declined' });
    expect(await db.select().from(formRequestFile)).toEqual([]);
  });

  it('keeps a started request out of the waiting list until it is decided', async () => {
    const { project, send, waiting } = await setup();
    await send();
    const [request] = await waiting();
    const one = project['form-requests']({ requestId: request!.id });

    expect((await one.start.post()).data).toMatchObject({ status: 'in_progress' });
    expect(await waiting()).toEqual([]);
    const started = await project['form-requests'].get({ query: { tab: 'in_progress' } });
    expect(started.data!.items).toHaveLength(1);
    expect((await one.start.post()).status).toBe(409);

    expect((await one.decline.post()).data).toMatchObject({ status: 'declined' });
    const decided = await project['form-requests'].get({ query: { tab: 'decided' } });
    expect(decided.data!.items).toHaveLength(1);
  });

  it('lists the requests of a workspace across projects for those who handle them', async () => {
    const { asOwner, send, workspaceId } = await setup();
    await send();
    await send({ subject: 'Second' });
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);

    const all = await asOwner['form-requests'].get({ query: { tab: 'waiting', workspaceId } });
    expect(all.data!.total).toBe(2);
    expect(all.data!.items[0]).toMatchObject({ projectKey: expect.stringContaining('.MKT') });
    const none = await asOwner['form-requests'].get({
      query: { tab: 'waiting', workspaceId: workspaceId + 99 },
    });
    expect(none.data!.total).toBe(0);
    const outsider = await other['form-requests'].get({ query: { tab: 'waiting', workspaceId } });
    expect(outsider.data!.total).toBe(0);
  });

  it('serves the list_intake_requests_all_projects MCP tool over the MCP-enabled projects', async () => {
    const { owner: person, asOwner, send } = await setup();
    await send();
    const view = (await asOwner.projects({ projectKey: 'MKT' }).get()).data!;
    const owner = await auth.api.createApiKey({ body: { userId: person.userId } });
    const call = async () => {
      const response = await open('/mcp', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${owner.key}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'list_intake_requests_all_projects', arguments: { tab: 'waiting' } },
        }),
      });
      const text = await response.text();
      const { result } = JSON.parse(text.slice(text.indexOf('data: ') + 6)) as {
        result: { structuredContent: { ok: boolean; data: { total: number } } };
      };
      return result.structuredContent;
    };

    expect(await call()).toMatchObject({ ok: true, data: { total: 1 } });
    const project = view.project;
    await asOwner.teams({ teamId: project.teamId }).mcp.patch({
      projects: [{ projectId: project.id, enabled: false }],
    });
    expect((await call()).data.total).toBe(0);
  });

  it('sweeps the files of a request that is gone', async () => {
    const { submit, asOwner } = await setup();
    await submit({}, [['shot.png', PNG]]);
    await asOwner.projects({ projectKey: 'MKT' }).delete();

    await sweepFiles();

    expect(await db.select().from(formRequestFile)).toEqual([]);
  });

  it('keeps the queue and the portal settings to those who may', async () => {
    const { workspaceId } = await setup();
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);

    const queue = await other
      .projects({ projectKey: 'MKT' })
      ['form-requests'].get({ query: { tab: 'waiting' } });
    const portal = await other.workspaces({ workspaceId }).portal.get();

    expect(queue.status).toBe(403);
    expect([403, 404]).toContain(portal.status);
  });
});
