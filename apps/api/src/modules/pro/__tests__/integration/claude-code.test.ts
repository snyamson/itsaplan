import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { app, authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { plainToolName, setModelProviders } from '#modules/agents/core/model-provider';
import { installClaudeCode } from '../../claude-code/install';
import { claudeCodeProvider } from '../../claude-code/provider';
import { toPrompt } from '../../claude-code/openai';

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  const project = await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  return { asOwner, teamId: project.data!.teamId };
}

describe('Claude Code provider', () => {
  beforeEach(async () => {
    await resetDb();
    installClaudeCode();
  });
  afterEach(() => setModelProviders());

  it('is listed beside the registry providers, with its models', async () => {
    const { asOwner, teamId } = await setup();
    const catalog = (await asOwner.teams({ teamId }).integrations.catalog.get()).data!;
    expect(catalog.find((one) => one.key === 'claude-code')).toMatchObject({
      kind: 'llm',
      label: 'Claude Code',
    });
    const models = await asOwner
      .teams({ teamId })
      .integrations.models({ provider: 'claude-code' })
      .get();
    expect(models.data).toMatchObject([{ id: 'sonnet' }, { id: 'opus' }, { id: 'haiku' }]);
  });

  it('is gone from the catalog on an instance that does not install it', async () => {
    setModelProviders();
    const { asOwner, teamId } = await setup();
    const catalog = (await asOwner.teams({ teamId }).integrations.catalog.get()).data!;
    expect(catalog.some((one) => one.key === 'claude-code')).toBe(false);
  });

  it('lets a team add it and an agent run on it', async () => {
    const { asOwner, teamId } = await setup();
    const credential = await asOwner
      .teams({ teamId })
      .integrations.post({ integrationKey: 'claude-code', label: 'Claude Code', credential: {} });
    expect(credential.status).toBe(201);
    const agent = await createAgent(asOwner, 'MKT', {
      name: 'Bot',
      username: 'bot',
      kind: 'internal',
      modelCredentialId: credential.data!.id,
      model: 'sonnet',
    });
    expect(agent.status).toBe(201);
  });

  it('keeps the sign-in to the owner, and reports none when nobody signed in', async () => {
    const { asOwner } = await setup();
    expect((await asOwner.god['claude-code'].get()).data).toEqual({
      connected: false,
      email: null,
      expiresAt: null,
      signingIn: false,
    });
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);
    expect((await other.god['claude-code'].get()).status).toBe(403);
    expect((await other.god['claude-code'].login.post()).status).toBe(403);
    expect((await other.god['claude-code'].login.get()).status).toBe(403);
    expect((await asOwner.god['claude-code'].login.get()).data).toEqual({ signingIn: false });
    expect((await asOwner.god['claude-code'].login.code.post({ code: 'x' })).status).toBe(409);
  });

  it('refuses a run while nobody is signed in', async () => {
    await setup();
    await expect(
      claudeCodeProvider.build({
        agent: {} as never,
        modelId: 'sonnet',
        sessionId: 's',
        tools: {},
      }),
    ).rejects.toThrow('not connected');
  });

  it('shows the tools of the agent under their own names', () => {
    expect(plainToolName('mcp__agent__list_projects')).toBe('list_projects');
    expect(plainToolName('list_projects')).toBe('list_projects');
  });
});

describe('Claude Code endpoint', () => {
  beforeEach(resetDb);

  const call = (path: string, token?: string, body?: unknown) =>
    app.handle(
      new Request(`http://localhost${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );

  it('keeps the tokens to the owner, shows each once, and lets one be revoked', async () => {
    const owner = authedApi((await signUpTestUser({ name: 'Owner' })).cookie);
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);
    const endpoint = owner.god['claude-code'].endpoint;
    expect((await other.god['claude-code'].endpoint.get()).status).toBe(403);
    expect(
      (await other.god['claude-code'].endpoint.tokens.post({ name: 'x', expiresIn: 'never' }))
        .status,
    ).toBe(403);
    expect((await endpoint.get()).data?.tokens).toEqual([]);

    const mail = (await endpoint.tokens.post({ name: 'Mail', expiresIn: '3m' })).data!;
    const batch = (await endpoint.tokens.post({ name: 'Batch', expiresIn: 'never' })).data!;
    const listed = (await endpoint.get()).data!.tokens;
    expect(listed.map((one) => one.name)).toEqual(['Mail', 'Batch']);
    expect(listed[0]!.expiresAt).not.toBeNull();
    expect(listed[1]!.expiresAt).toBeNull();
    expect(JSON.stringify(listed)).not.toContain(mail.token);

    expect((await call('/v1/models', mail.token)).status).toBe(200);
    expect((await call('/v1/models', batch.token)).status).toBe(200);

    expect((await endpoint.tokens({ id: mail.id }).delete()).status).toBe(204);
    expect((await call('/v1/models', mail.token)).status).toBe(401);
    expect((await call('/v1/models', batch.token)).status).toBe(200);
    expect((await endpoint.tokens({ id: mail.id }).delete()).status).toBe(404);
  });

  it('refuses a token past its expiry', async () => {
    const owner = authedApi((await signUpTestUser({ name: 'Owner' })).cookie);
    const { token } = (
      await owner.god['claude-code'].endpoint.tokens.post({ name: 'Mail', expiresIn: '1m' })
    ).data!;
    expect((await call('/v1/models', token)).status).toBe(200);
    const realNow = Date.now;
    Date.now = () => realNow() + 32 * 24 * 60 * 60 * 1000;
    try {
      expect((await call('/v1/models', token)).status).toBe(401);
    } finally {
      Date.now = realNow;
    }
  });

  it('refuses a call without the token, in the shape OpenAI clients read', async () => {
    const answer = await call('/v1/chat/completions', 'cce_wrong', {
      model: 'sonnet',
      messages: [{ role: 'user', content: 'Hi' }],
    });
    expect(answer.status).toBe(401);
    expect(await answer.json()).toMatchObject({ error: { code: 'invalid_api_key' } });
    expect((await call('/v1/models')).status).toBe(401);
  });

  it('lists the models and refuses a bad request or a run while nobody is signed in', async () => {
    const owner = authedApi((await signUpTestUser({ name: 'Owner' })).cookie);
    const { token } = (
      await owner.god['claude-code'].endpoint.tokens.post({ name: 'Mail', expiresIn: 'never' })
    ).data!;
    const models = await (await call('/v1/models', token)).json();
    expect(models).toMatchObject({
      object: 'list',
      data: [{ id: 'sonnet' }, { id: 'opus' }, { id: 'haiku' }],
    });
    expect((await call('/v1/chat/completions', token, { model: 'sonnet' })).status).toBe(400);
    const run = await call('/v1/chat/completions', token, {
      model: 'sonnet',
      messages: [{ role: 'user', content: 'Hi' }],
    });
    expect(run.status).toBe(503);
  });

  it('passes the calls and results of the history to the model', () => {
    const prompt = toPrompt([
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: 'Weather?' },
      {
        role: 'assistant',
        content: null,
        tool_calls: [{ id: 'c1', function: { name: 'weather', arguments: '{"city":"Oslo"}' } }],
      },
      { role: 'tool', tool_call_id: 'c1', content: 'Sunny' },
    ]);
    expect(prompt).toEqual([
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: [{ type: 'text', text: 'Weather?' }] },
      {
        role: 'assistant',
        content: [
          { type: 'tool-call', toolCallId: 'c1', toolName: 'weather', input: { city: 'Oslo' } },
        ],
      },
      {
        role: 'tool',
        content: [
          {
            type: 'tool-result',
            toolCallId: 'c1',
            toolName: 'weather',
            output: { type: 'text', value: 'Sunny' },
          },
        ],
      },
    ]);
  });
});
