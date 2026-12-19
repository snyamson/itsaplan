import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { asc, eq } from 'drizzle-orm';
import { db, agentRun } from '@repo/db';
import { workflow, workflowRunStep } from '@repo/db/schema/pro';
import { markRunFailed, markRunSuccess } from '#modules/agents/core/run-queue';
import { app, authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { advance } from '../../workflows/engine';
import { installWorkflows, stepAdmission } from '../../workflows/install';
import { tickWorkflows } from '../../workflows/triggers';
import { setWorkspaceLocks } from '#shared/workspace-locks';

let uninstall: () => void;

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const columns = (await asOwner.projects({ projectKey: 'MKT' }).get()).data!.columns;
  const agent = async (username: string) =>
    (await createAgent(asOwner, 'MKT', { name: username, username, kind: 'external' })).data!.agent;
  const writer = await agent('writer');
  const checker = await agent('checker');
  const project = asOwner.projects({ projectKey: 'MKT' });
  const draftAndReview = [
    { agentId: writer.id, task: 'Write the draft' },
    { agentId: checker.id, task: 'Review the draft', backTo: 0 },
  ];
  const create = (input: Partial<Parameters<typeof project.workflows.post>[0]> = {}) =>
    project.workflows.post({
      name: 'Draft',
      steps: draftAndReview,
      status: 'active',
      trigger: 'manual',
      ...input,
    });
  const run = async (workflowId: number) =>
    (await project.workflows({ workflowId }).runs.post({})).data!.runId;
  const read = async (runId: number) => (await project['workflow-runs']({ runId }).get()).data!;
  const createIssue = () => project.issues.post({ title: 'A bug', columnId: columns[0]!.id });
  return { asOwner, project, writer, checker, create, run, read, createIssue };
}

const queued = () => db.select().from(agentRun).orderBy(asc(agentRun.id));

// Ends the newest queued agent run as its runner would.
async function answer(output: string) {
  const [run] = (await queued()).filter((one) => one.status === 'pending').slice(-1);
  await markRunSuccess(run!.id, output, { inputTokens: 10, outputTokens: 5 });
  return run!.id;
}

const call = (url: string, body = '') =>
  app.handle(
    new Request(`http://localhost${new URL(url).pathname}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    }),
  );

describe('workflows', () => {
  beforeEach(async () => {
    await resetDb();
    uninstall = installWorkflows();
  });

  afterEach(() => uninstall());

  it('hands each result to the next step', async () => {
    const { writer, checker, create, run, read } = await setup();
    const runId = await run((await create()).data!.id);

    await answer('Draft one');
    await answer('Looks right.\nAPPROVE');

    expect(await read(runId)).toMatchObject({
      status: 'success',
      tokens: 30,
      steps: [
        { stepIndex: 0, status: 'success', output: 'Draft one' },
        { stepIndex: 1, status: 'success' },
      ],
    });
    const [first, second] = await queued();
    expect(first).toMatchObject({ agentId: writer.id, trigger: 'event' });
    expect(second).toMatchObject({ agentId: checker.id });
    expect(second!.prompt).toContain('Draft one');
    expect(second!.prompt).toContain('APPROVE or SEND BACK');
  });

  it('sends the work back with the notes', async () => {
    const { create, run, read } = await setup();
    const runId = await run((await create()).data!.id);

    await answer('Draft one');
    await answer('Add a title.\n**SEND BACK**');

    const fix = (await queued()).at(-1)!;
    expect(fix.prompt).toContain('Draft one');
    expect(fix.prompt).toContain('Add a title.');
    await answer('Draft two');
    await answer('APPROVE');
    expect(await read(runId)).toMatchObject({
      status: 'success',
      steps: [{}, { status: 'sent_back' }, { output: 'Draft two' }, { status: 'success' }],
    });
  });

  it('hands the work, not a verdict, past a second reviewer', async () => {
    const { writer, checker, create, run } = await setup();
    const steps = [
      { agentId: writer.id, task: 'Write' },
      { agentId: checker.id, task: 'Check the facts', backTo: 0 },
      { agentId: checker.id, task: 'Check the tone', backTo: 0 },
      { agentId: writer.id, task: 'Publish' },
    ];
    await run((await create({ steps })).data!.id);

    await answer('The article');
    await answer('Facts hold.\nAPPROVE');
    await answer('Tone holds.\nAPPROVE');

    expect((await queued()).at(-1)!.prompt).toContain('Result of the step before:\nThe article');
    expect(
      (await create({ steps: [steps[0]!, steps[1]!, { ...steps[2]!, backTo: 1 }] })).status,
    ).toBe(400);
  });

  it('gives up after the third send back', async () => {
    const { create, run, read } = await setup();
    const runId = await run((await create()).data!.id);

    for (let round = 0; round < 4; round++) {
      await answer('Draft');
      await answer('SEND BACK');
    }

    expect(await read(runId)).toMatchObject({
      status: 'failed',
      error: 'Sent back more than 3 times',
    });
    expect(await queued()).toHaveLength(8);
  });

  it('fails when the reviewer gives no verdict', async () => {
    const { create, run, read } = await setup();
    const runId = await run((await create()).data!.id);

    await answer('Draft');
    await answer('I would not APPROVE this yet');

    expect(await read(runId)).toMatchObject({
      status: 'failed',
      steps: [{}, { status: 'failed' }],
    });
  });

  it('stops at a failed step and ignores a repeated end', async () => {
    const { create, run, read } = await setup();
    const workflowId = (await create()).data!.id;
    const failing = await run(workflowId);
    await markRunFailed((await queued())[0]!.id, 'No model');
    expect(await read(failing)).toMatchObject({ status: 'failed', error: 'No model' });
    expect(await queued()).toHaveLength(1);

    const going = await run(workflowId);
    await advance(await answer('Draft'));
    await advance((await queued())[1]!.id);

    expect((await read(going)).steps).toHaveLength(2);
  });

  it('cancels a run and its queued agent run', async () => {
    const { project, create, run, read } = await setup();
    const runId = await run((await create()).data!.id);

    const canceled = await project['workflow-runs']({ runId }).cancel.post();

    expect(canceled.status).toBe(204);
    expect(await read(runId)).toMatchObject({ status: 'canceled' });
    expect(await queued()).toMatchObject([{ status: 'canceled' }]);
    expect((await project['workflow-runs']({ runId }).cancel.post()).status).toBe(409);
  });

  it('fails a run whose agent run is gone', async () => {
    const { create, run, read } = await setup();
    const runId = await run((await create()).data!.id);
    await db.delete(agentRun).where(eq(agentRun.id, (await queued())[0]!.id));

    await tickWorkflows();

    expect(await read(runId)).toMatchObject({ status: 'failed' });
  });

  it('starts on an issue event, up to its daily number', async () => {
    const { create, createIssue } = await setup();
    await create({ trigger: 'issue.created', options: { perDay: 1 } });

    const issue = await createIssue();
    await createIssue();

    expect(await queued()).toMatchObject([{ issueId: issue.data!.id }]);
    expect((await queued())[0]!.prompt).toContain('was created');
  });

  it('starts when its time is due, once', async () => {
    const { create } = await setup();
    const created = await create({ trigger: 'cron', cron: '0 6 * * *' });
    expect(created.data!.nextRunAt).not.toBeNull();
    await db
      .update(workflow)
      .set({ nextRunAt: new Date(Date.now() - 1000) })
      .where(eq(workflow.id, created.data!.id));

    await tickWorkflows();
    await tickWorkflows();

    expect(await queued()).toHaveLength(1);
  });

  it('waits while its workspace is locked, then starts', async () => {
    const { asOwner, create, createIssue } = await setup();
    const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
    const created = await create({ trigger: 'cron', cron: '0 6 * * *' });
    await create({ name: 'On create', trigger: 'issue.created' });
    await db
      .update(workflow)
      .set({ nextRunAt: new Date(Date.now() - 1000) })
      .where(eq(workflow.id, created.data!.id));
    setWorkspaceLocks({ locked: () => new Set([workspaceId]), message: 'Locked' });
    try {
      await createIssue();
      await tickWorkflows();
      expect(await queued()).toEqual([]);
    } finally {
      setWorkspaceLocks();
    }

    await tickWorkflows();

    expect(await queued()).toHaveLength(1);
  });

  it('holds a running step back while its workspace is locked', async () => {
    const { asOwner, create, run } = await setup();
    const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
    const runId = await run((await create()).data!.id);
    const [step] = await db.select().from(workflowRunStep).where(eq(workflowRunStep.runId, runId));
    const [queued] = await db.select().from(agentRun).where(eq(agentRun.id, step!.agentRunId!));
    const admit = () =>
      stepAdmission({
        id: queued!.id,
        agentId: queued!.agentId,
        projectId: queued!.projectId,
        issueId: null,
        scheduleId: null,
        trigger: 'event',
      });

    expect(await admit()).toBe(0);
    setWorkspaceLocks({ locked: () => new Set([workspaceId]), message: 'Locked' });
    try {
      expect(await admit()).toBeGreaterThan(0);
    } finally {
      setWorkspaceLocks();
    }
    expect(await admit()).toBe(0);
  });

  it('keeps a workflow among the favorites of the one who starred it', async () => {
    const { asOwner, project, create } = await setup();
    const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
    const id = (await create()).data!.id;

    expect(
      (await project.workflows({ workflowId: id }).favorite.put({ isFavorite: true })).status,
    ).toBe(204);

    expect((await project.workflows.get()).data![0]).toMatchObject({ id, isFavorite: true });
    const listed = (await asOwner.workspaces({ workspaceId }).favorites.get()).data!;
    expect(listed).toMatchObject([
      { target: { kind: 'extension', extensionKind: 'workflow', id, title: 'Draft' } },
    ]);

    await project.workflows({ workflowId: id }).favorite.put({ isFavorite: false });
    expect((await project.workflows.get()).data![0]).toMatchObject({ isFavorite: false });
    expect((await asOwner.workspaces({ workspaceId }).favorites.get()).data).toEqual([]);

    await project.workflows({ workflowId: id }).favorite.put({ isFavorite: true });
    await project.workflows({ workflowId: id }).delete();
    expect((await asOwner.workspaces({ workspaceId }).favorites.get()).data).toEqual([]);
  });

  it('lists the workflows and runs of a workspace for those who may read them', async () => {
    const { asOwner, create, run } = await setup();
    const workspaceId = (await asOwner.workspaces.get()).data![0]!.id;
    const id = (await create()).data!.id;
    const runId = await run(id);
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);

    const flows = await asOwner.workflows.get({ query: { workspaceId } });
    expect(flows.data!.items).toMatchObject([
      { id, name: 'Draft', steps: 2, projectName: 'Marketing', lastRunStatus: 'running' },
    ]);
    expect(flows.data!.items[0]!.projectKey).toContain('.MKT');
    const runs = await asOwner['workflow-runs'].get({ query: { workspaceId, workflowId: id } });
    expect(runs.data!.items).toMatchObject([{ id: runId, workflowName: 'Draft' }]);

    expect((await other.workflows.get({ query: { workspaceId } })).data!.total).toBe(0);
    expect((await other['workflow-runs'].get({ query: { workspaceId } })).data!.total).toBe(0);
  });

  it('has no daily number on a cron unless one is set', async () => {
    const { create } = await setup();
    const id = (await create({ trigger: 'cron', cron: '0 * * * *' })).data!.id;

    for (let time = 0; time < 21; time++) {
      await db
        .update(workflow)
        .set({ nextRunAt: new Date(Date.now() - 1000) })
        .where(eq(workflow.id, id));
      await tickWorkflows();
    }

    expect(await queued()).toHaveLength(21);
  });

  it('cancels the queued agent run of a deleted workflow', async () => {
    const { project, create, run } = await setup();
    const workflowId = (await create()).data!.id;
    await run(workflowId);

    expect((await project.workflows({ workflowId }).delete()).status).toBe(204);

    expect(await queued()).toMatchObject([{ status: 'canceled' }]);
  });

  it('starts from its webhook address with the body as data', async () => {
    const { project, create } = await setup();
    const created = await create({ trigger: 'webhook', options: { perDay: 2 } });
    const url = created.data!.webhookUrl!;
    expect((await project.workflows.get()).data![0]!.webhookUrl).toBeUndefined();

    expect((await call(url, '{"order":7}')).status).toBe(202);
    expect((await queued())[0]!.prompt).toMatch(/<(data-[0-9a-f]{16})>\n\{"order":7\}\n<\/\1>/);
    expect((await call(url, 'x'.repeat(16 * 1024 + 1))).status).toBe(413);
    expect((await call(`${url}x`)).status).toBe(404);
    expect((await call(url)).status).toBe(202);
    expect((await call(url)).status).toBe(429);

    const renewed = await project.workflows({ workflowId: created.data!.id }).webhook.post();
    expect(renewed.data!.webhookUrl).not.toBe(url);
    expect((await call(url)).status).toBe(404);
  });

  it('refuses steps and triggers it cannot run', async () => {
    const { writer, create } = await setup();
    const step = { agentId: writer.id, task: 'Do it' };

    expect((await create({ steps: [{ ...step, backTo: 0 }] })).status).toBe(400);
    expect((await create({ steps: [{ agentId: 999_999, task: 'Do it' }] })).status).toBe(400);
    expect((await create({ trigger: 'nope' })).status).toBe(400);
    expect((await create({ trigger: 'cron' })).status).toBe(400);
    expect((await create({ trigger: 'webhook', options: { priorities: ['high'] } })).status).toBe(
      400,
    );
  });

  it('keeps people outside the project out', async () => {
    const { create } = await setup();
    const workflowId = (await create()).data!.id;
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);

    const project = other.projects({ projectKey: 'MKT' });
    expect((await project.workflows.get()).status).toBeGreaterThanOrEqual(403);
    expect((await project.workflows({ workflowId }).runs.post({})).status).toBeGreaterThanOrEqual(
      403,
    );
  });
});
