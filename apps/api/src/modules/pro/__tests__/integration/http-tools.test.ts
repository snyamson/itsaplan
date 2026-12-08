import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import * as net from '@repo/net';
import { setExtraIntegrations } from '@repo/agent-tools';
import { authedApi, type Api, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { setToolSource } from '#modules/agents/tools/extension';
import { agentToolSet } from '#modules/agents/tools/service';
import { installHttpTools } from '../../http-tools/install';

const credentials = (api: Api, teamId: number) => api.teams({ teamId }).integrations;
const httpTools = (api: Api, teamId: number) => api.teams({ teamId })['http-tools'];
const agentTools = (api: Api, teamId: number) => api.teams({ teamId })['agent-tools'];

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  const project = await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const teamId = project.data!.teamId;
  const credential = await credentials(asOwner, teamId).post({
    integrationKey: 'http_service',
    label: 'Blog API',
    credential: { url: 'https://blog.example.com/api', apiKey: 'secret-key' },
  });
  return { asOwner, teamId, credentialId: credential.data!.id };
}

const definition = (credentialId: number) => ({
  credentialId,
  title: 'Publish a post',
  description: 'Publishes a post on the blog.',
  method: 'POST' as const,
  path: '/posts',
  params: [{ name: 'title', type: 'string' as const, in: 'body' as const, required: true }],
});

describe('HTTP tools', () => {
  beforeEach(async () => {
    await resetDb();
    installHttpTools();
  });

  afterEach(() => {
    setExtraIntegrations();
    setToolSource();
  });

  it('is listed and searched as a configured tool', async () => {
    const { asOwner, teamId, credentialId } = await setup();
    const created = await httpTools(asOwner, teamId).post(definition(credentialId));
    expect(created.status).toBe(201);

    const found = await agentTools(asOwner, teamId).get({ query: { search: 'publish' } });
    expect(found.data!.items).toMatchObject([
      {
        id: created.data!.id,
        source: 'http',
        label: 'Publish a post',
        integrationKey: 'http_service',
        supported: true,
      },
    ]);
  });

  it('is updated, and deleted with the configured tool', async () => {
    const { asOwner, teamId, credentialId } = await setup();
    const id = (await httpTools(asOwner, teamId).post(definition(credentialId))).data!.id;

    const updated = await httpTools(
      asOwner,
      teamId,
    )({ agentToolId: id }).put({
      ...definition(credentialId),
      title: 'Draft a post',
    });
    expect(updated.data).toMatchObject({ id, title: 'Draft a post' });

    await agentTools(asOwner, teamId)({ agentToolId: id }).delete();
    const gone = await httpTools(asOwner, teamId)({ agentToolId: id }).get();
    expect(gone.status).toBe(404);
  });

  it('takes only an HTTP API credential of the team, and a definition it can send', async () => {
    const { asOwner, teamId, credentialId } = await setup();
    const missing = await httpTools(asOwner, teamId).post(definition(credentialId + 1000));
    expect(missing.status).toBe(400);
    const unsendable = await httpTools(asOwner, teamId).post({
      ...definition(credentialId),
      path: '//evil.example/x',
    });
    expect(unsendable.status).toBe(400);
  });

  it("refuses another team's connection and hides another team's tool", async () => {
    const { asOwner, teamId, credentialId } = await setup();
    const id = (await httpTools(asOwner, teamId).post(definition(credentialId))).data!.id;
    const asOther = authedApi((await signUpTestUser({ name: 'Other' })).cookie);
    const otherTeam = (await createProject(asOther, { key: 'OPS', name: 'Operations' })).data!
      .teamId;

    const created = await httpTools(asOther, otherTeam).post(definition(credentialId));
    expect(created.status).toBe(400);
    const read = await httpTools(asOther, otherTeam)({ agentToolId: id }).get();
    expect(read.status).toBe(404);
    const written = await httpTools(
      asOther,
      otherTeam,
    )({ agentToolId: id }).put(definition(credentialId));
    expect(written.status).toBe(404);

    const theirs = await credentials(asOther, otherTeam).post({
      integrationKey: 'http_service',
      credential: { url: 'https://other.example.com' },
    });
    const moved = await httpTools(
      asOwner,
      teamId,
    )({ agentToolId: id }).put(definition(theirs.data!.id));
    expect(moved.status).toBe(400);
  });

  it('refuses a credential of another integration', async () => {
    const { asOwner, teamId } = await setup();
    const other = await credentials(asOwner, teamId).post({
      integrationKey: 'baserow',
      credential: { token: 'token' },
    });
    expect(other.status).toBe(201);
    const refused = await httpTools(asOwner, teamId).post(definition(other.data!.id));
    expect(refused.status).toBe(400);
  });

  it('is closed to people outside the team', async () => {
    const { teamId, credentialId } = await setup();
    const outsider = await signUpTestUser({ name: 'Outsider' });
    const refused = await httpTools(authedApi(outsider.cookie), teamId).post(
      definition(credentialId),
    );
    expect(refused.status).toBe(404);
  });

  it('sends the request of an enabled tool and keeps the key from the answer', async () => {
    const { asOwner, teamId, credentialId } = await setup();
    const id = (await httpTools(asOwner, teamId).post(definition(credentialId))).data!.id;
    const agent = (
      await createAgent(asOwner, 'MKT', { name: 'Bot', username: 'bot', kind: 'external' })
    ).data!.agent;
    await asOwner
      .teams({ teamId })
      ['ai-agents']({ agentId: agent.id })
      ['tool-configs'].put({
        agentToolIds: [id],
      });
    const sent = spyOn(net, 'pinnedFetch').mockResolvedValue(
      new Response('you sent secret-key', { status: 201 }),
    );

    try {
      const [tool] = await agentToolSet({ id: agent.id, teamId });
      expect(tool.name).toBe('http_publish_a_post');
      const answer = await tool.run({ title: 'Hello' });

      expect(answer).toEqual({ status: 201, body: 'you sent [redacted]' });
      expect(sent.mock.calls[0]![0]).toBe('https://blog.example.com/api/posts');
      expect(sent.mock.calls[0]![1]).toMatchObject({
        method: 'POST',
        body: '{"title":"Hello"}',
        publicOnly: true,
      });
    } finally {
      sent.mockRestore();
    }
  });
});
