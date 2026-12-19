import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { plainToolName, setModelProviders } from '#modules/agents/core/model-provider';
import { installClaudeCode } from '../../claude-code/install';
import { claudeCodeProvider } from '../../claude-code/provider';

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
