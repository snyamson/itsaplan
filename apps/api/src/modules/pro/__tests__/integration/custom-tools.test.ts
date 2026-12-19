import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { setToolSource } from '#modules/agents/tools/extension';
import { agentToolSet } from '#modules/agents/tools/service';
import { installCustomTools } from '../../custom-tools/install';

const SOURCE = `import { defineTool, z } from '@itsaplan/tools';
export default [
  defineTool({
    name: 'word_count',
    label: 'Word count',
    description: 'Count the words in a text.',
    input: z.object({ text: z.string() }),
    run: ({ text }) => ({ words: text.split(/\\s+/).filter(Boolean).length }),
  }),
  defineTool({
    name: 'show_env',
    description: 'Names of the environment variables.',
    input: z.object({}),
    run: () => Object.keys(process.env),
  }),
];`;

const file = (source: string, name = 'text-tools.ts') => ({
  file: new File([source], name, { type: 'text/plain' }),
});

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  const project = await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  return { asOwner, teamId: project.data!.teamId };
}

describe('custom AI tools', () => {
  beforeEach(async () => {
    await resetDb();
    installCustomTools();
  });
  afterEach(() => setToolSource());

  it('reads the tools of an uploaded file', async () => {
    const { asOwner } = await setup();
    const uploaded = await asOwner.god['custom-tools'].post(file(SOURCE));
    expect(uploaded.status).toBe(200);
    expect(uploaded.data).toMatchObject({
      name: 'text-tools',
      tools: [{ name: 'word_count', label: 'Word count' }, { name: 'show_env' }],
      teamIds: [],
    });
  });

  it('refuses a file that is not a tool file, and an upload by someone who is not the owner', async () => {
    const { asOwner } = await setup();
    expect((await asOwner.god['custom-tools'].post(file('export default 1;'))).status).toBe(400);
    expect((await asOwner.god['custom-tools'].post(file(SOURCE, 'bad name.ts'))).status).toBe(400);

    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);
    expect((await other.god['custom-tools'].post(file(SOURCE))).status).toBe(403);
    expect((await other.god['custom-tools'].get()).status).toBe(403);
  });

  it('offers a team only the tools it is granted, and runs them for its agents', async () => {
    const { asOwner, teamId } = await setup();
    const pkg = (await asOwner.god['custom-tools'].post(file(SOURCE))).data!;
    const team = asOwner.teams({ teamId });

    expect((await team['custom-tools'].get()).data).toEqual([]);
    expect(
      (await team['custom-tools'].post({ packageId: pkg.id, tool: 'word_count' })).status,
    ).toBe(404);

    await asOwner.god['custom-tools']({ packageId: pkg.id }).teams.put({ teamIds: [teamId] });
    const offered = (await team['custom-tools'].get()).data!;
    expect(offered.map((one) => one.tool.name)).toEqual(['word_count', 'show_env']);

    const enabled = await team['custom-tools'].post({ packageId: pkg.id, tool: 'word_count' });
    const again = await team['custom-tools'].post({ packageId: pkg.id, tool: 'word_count' });
    expect(again.data!.agentToolId).toBe(enabled.data!.agentToolId);

    const agent = (
      await createAgent(asOwner, 'MKT', { name: 'Bot', username: 'bot', kind: 'external' })
    ).data!.agent;
    await team['ai-agents']({ agentId: agent.id })['tool-configs'].put({
      agentToolIds: [enabled.data!.agentToolId],
    });
    const [tool] = await agentToolSet({ id: agent.id, teamId });
    expect(tool!.name).toBe('custom_word_count');
    expect(await tool!.run({ text: 'one two  three' })).toEqual({ words: 3 });
  });

  it('runs a tool with an empty environment', async () => {
    const { asOwner, teamId } = await setup();
    const pkg = (await asOwner.god['custom-tools'].post(file(SOURCE))).data!;
    await asOwner.god['custom-tools']({ packageId: pkg.id }).teams.put({ teamIds: [teamId] });
    const team = asOwner.teams({ teamId });
    const id = (await team['custom-tools'].post({ packageId: pkg.id, tool: 'show_env' })).data!
      .agentToolId;
    const agent = (
      await createAgent(asOwner, 'MKT', { name: 'Bot', username: 'bot', kind: 'external' })
    ).data!.agent;
    await team['ai-agents']({ agentId: agent.id })['tool-configs'].put({ agentToolIds: [id] });

    const [tool] = await agentToolSet({ id: agent.id, teamId });
    const names = (await tool!.run({})) as string[];
    expect(names).not.toContain('DATABASE_URL');
    expect(names.join()).not.toMatch(/SECRET|KEY|TOKEN|DATABASE/);
  });

  it('takes the tools away from a team that is no longer granted, and with a deleted file', async () => {
    const { asOwner, teamId } = await setup();
    const pkg = (await asOwner.god['custom-tools'].post(file(SOURCE))).data!;
    const grants = asOwner.god['custom-tools']({ packageId: pkg.id });
    await grants.teams.put({ teamIds: [teamId] });
    const team = asOwner.teams({ teamId });
    await team['custom-tools'].post({ packageId: pkg.id, tool: 'word_count' });

    await grants.teams.put({ teamIds: [] });
    expect((await team['custom-tools'].get()).data).toEqual([]);
    expect((await asOwner.teams({ teamId })['agent-tools'].get({ query: {} })).data!.items).toEqual(
      [],
    );

    await grants.delete();
    expect((await asOwner.god['custom-tools'].get()).data).toEqual([]);
  });
  it('refuses a second tool with a name the team already has, and runs calls at once', async () => {
    const { asOwner, teamId } = await setup();
    const first = (await asOwner.god['custom-tools'].post(file(SOURCE, 'one.ts'))).data!;
    const second = (await asOwner.god['custom-tools'].post(file(SOURCE, 'two.ts'))).data!;
    const team = asOwner.teams({ teamId });
    for (const pkg of [first, second]) {
      await asOwner.god['custom-tools']({ packageId: pkg.id }).teams.put({ teamIds: [teamId] });
    }
    const made = await team['custom-tools'].post({ packageId: first.id, tool: 'word_count' });
    const clash = await team['custom-tools'].post({ packageId: second.id, tool: 'word_count' });
    expect(clash.status).toBe(409);

    const agent = (
      await createAgent(asOwner, 'MKT', { name: 'Bot', username: 'bot', kind: 'external' })
    ).data!.agent;
    await team['ai-agents']({ agentId: agent.id })['tool-configs'].put({
      agentToolIds: [made.data!.agentToolId],
    });
    const [tool] = await agentToolSet({ id: agent.id, teamId });
    const answers = await Promise.all(
      ['a', 'a b', 'a b c', 'a b c d'].map((text) => tool!.run({ text })),
    );
    expect(answers).toEqual([{ words: 1 }, { words: 2 }, { words: 3 }, { words: 4 }]);
  });
});
