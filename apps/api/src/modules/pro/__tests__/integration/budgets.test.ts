import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { SpanType } from '@mastra/core/observability';
import { db } from '@repo/db';
import { sql } from 'drizzle-orm';
import { authedApi, createProject, ownWorkspaceId } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { createAgent, projectIdOf, teamOf } from '#tests/helpers/agents';
import { resetDb } from '#tests/helpers/db';
import { runRefusal, setRunRefusal } from '#modules/agents/core/run-refusal';
import { getStore } from '#modules/agents/core/runtime/store';
import { budgetRefusal, sweepBudgets, type BudgetWarning } from '../../budgets/enforce';
import { forgetSpendRefreshes } from '../../budgets/spend';

let nextId = 0;
const spanId = () => `budget-span-${++nextId}`;

// One run with one model call of a million input tokens, which costs $0.25.
async function seedRun(
  metadata: Record<string, unknown>,
  startedAt = new Date(),
  model = 'gpt-5-mini',
): Promise<void> {
  await getStore().init();
  const store = (await getStore().getStore('observability'))!;
  const traceId = spanId();
  const root = spanId();
  const span = { traceId, isEvent: false, startedAt, endedAt: startedAt };
  await store.createSpan({
    span: { ...span, spanId: root, name: 'agent run', spanType: SpanType.AGENT_RUN, metadata },
  });
  await store.createSpan({
    span: {
      ...span,
      spanId: spanId(),
      parentSpanId: root,
      name: 'inference: 0',
      spanType: SpanType.MODEL_INFERENCE,
      attributes: { provider: 'openai', model, usage: { inputTokens: 1_000_000, outputTokens: 0 } },
    },
  });
}

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const agent = await createAgent(asOwner, 'MKT', {
    name: 'Scout',
    username: 'scout',
    kind: 'internal',
  });
  const teamId = await teamOf(asOwner, 'MKT');
  const projectId = await projectIdOf(asOwner, 'MKT');
  const workspaceId = await ownWorkspaceId(asOwner);
  const work = { agentId: agent.data!.agent.id, teamId, projectId, userId: owner.userId };
  const meta = { agentId: work.agentId, teamId, projectId, userId: owner.userId };
  const budgets = asOwner.workspaces({ workspaceId }).budgets;
  return { owner, asOwner, workspaceId, teamId, projectId, work, meta, budgets };
}

const recorder = () => {
  const sent: BudgetWarning[] = [];
  return { sent, send: async (warning: BudgetWarning) => (sent.push(warning), true) };
};

describe('agent budgets', () => {
  beforeEach(async () => {
    await resetDb();
    forgetSpendRefreshes();
    setRunRefusal(budgetRefusal);
  });
  afterEach(() => setRunRefusal());

  it('lets runs start below a budget and refuses them once it is spent', async () => {
    const { work, meta, budgets } = await setup();
    await seedRun(meta);
    const created = await budgets.post({ scope: 'workspace', period: 'month', limit: 1 });
    expect(created.status).toBe(201);
    expect(await runRefusal(work)).toBeNull();

    await budgets({ budgetId: created.data!.id }).patch({ limit: 0.25 });
    expect(await runRefusal(work)).toContain('budget');
  });

  it('applies a budget only to what it covers', async () => {
    const { asOwner, work, meta, teamId, projectId, budgets } = await setup();
    await createProject(asOwner, { key: 'OPS', name: 'Operations' });
    const other = await projectIdOf(asOwner, 'OPS');
    await seedRun(meta);

    await budgets.post({ scope: 'project', projectId, period: 'day', limit: 0.1 });
    expect(await runRefusal(work)).toContain('project');
    expect(await runRefusal({ ...work, projectId: other })).toBeNull();

    await budgets.post({ scope: 'person', period: 'day', limit: 0.1 });
    expect(await runRefusal({ ...work, projectId: other })).toContain('Your');
    expect(await runRefusal({ ...work, projectId: other, userId: null })).toBeNull();

    await budgets.post({ scope: 'team', teamId, period: 'week', limit: 0.1 });
    expect(await runRefusal({ ...work, projectId: other, userId: null })).toContain('team');
  });

  it('counts only the current period, and keeps what was spent after traces are pruned', async () => {
    const { work, meta, budgets } = await setup();
    await seedRun(meta, new Date(Date.now() - 3 * 86_400_000));
    await budgets.post({ scope: 'workspace', period: 'day', limit: 0.2 });
    expect(await runRefusal(work)).toBeNull();

    await seedRun(meta);
    forgetSpendRefreshes();
    expect(await runRefusal(work)).toContain('budget');

    await db.execute(sql`DELETE FROM mastra_ai_spans`);
    forgetSpendRefreshes();
    expect(await runRefusal(work)).toContain('budget');
  });

  it('lets the run start when the check itself fails', async () => {
    const { work, meta, budgets } = await setup();
    await seedRun(meta);
    await budgets.post({ scope: 'workspace', period: 'month', limit: 0.1 });
    await db.execute(sql`ALTER TABLE agent_budget RENAME TO agent_budget_gone`);
    try {
      expect(await runRefusal(work)).toBeNull();
    } finally {
      await db.execute(sql`ALTER TABLE agent_budget_gone RENAME TO agent_budget`);
    }
  });

  it('warns the owner once per period from 80% of a budget', async () => {
    const { owner, meta, budgets } = await setup();
    await seedRun(meta);
    const created = await budgets.post({ scope: 'workspace', period: 'month', limit: 1 });
    const mail = recorder();
    await sweepBudgets(mail.send);
    expect(mail.sent).toEqual([]);

    await budgets({ budgetId: created.data!.id }).patch({ limit: 0.3 });
    forgetSpendRefreshes();
    await sweepBudgets(mail.send);
    await sweepBudgets(mail.send);
    expect(mail.sent).toMatchObject([{ to: owner.email, spent: 0.25, limit: 0.3 }]);
  });

  it('tries the warning again when it could not be sent', async () => {
    const { meta, budgets } = await setup();
    await seedRun(meta);
    await budgets.post({ scope: 'workspace', period: 'month', limit: 0.3 });
    await sweepBudgets(async () => false);
    await sweepBudgets(async () => {
      throw new Error('mail server down');
    });
    const mail = recorder();
    await sweepBudgets(mail.send);
    expect(mail.sent).toHaveLength(1);
  });

  it('reports what each budget has spent, and the calls it could not price', async () => {
    const { meta, budgets } = await setup();
    await seedRun(meta);
    await seedRun(meta, new Date(), 'no-such-model');
    await budgets.post({ scope: 'person', period: 'month', limit: 5 });

    const view = (await budgets.get()).data!;
    expect(view.spentThisMonth).toBeCloseTo(0.25, 6);
    expect(view.unpricedCalls).toBe(1);
    expect(view.budgets).toMatchObject([{ scope: 'person', limit: 5, state: 'ok', over: 0 }]);
    expect(view.budgets[0]!.spent).toBeCloseTo(0.25, 6);
  });

  it('files a run once, under the person it was for', async () => {
    const { work, meta, budgets } = await setup();
    // An agent chatting on somebody's behalf: the caller is its bot, the work theirs.
    await seedRun({ ...meta, userId: 'agent-bot', initiatorUserId: work.userId });
    await budgets.post({ scope: 'person', period: 'day', limit: 0.2 });
    expect(await runRefusal(work)).toContain('Your');
    forgetSpendRefreshes();
    expect((await budgets.get()).data!.spentThisMonth).toBeCloseTo(0.25, 6);
  });

  it('prices the runs still traced again when a price is set or changed', async () => {
    const { meta, asOwner, workspaceId, budgets } = await setup();
    const prices = asOwner.workspaces({ workspaceId })['model-prices'];
    await seedRun(meta, new Date(), 'house-model');
    expect((await budgets.get()).data).toMatchObject({ spentThisMonth: 0, unpricedCalls: 1 });

    const model = { provider: 'openai', model: 'house-model', output: 2 };
    const price = await prices.put({ ...model, input: 2 });
    forgetSpendRefreshes();
    expect((await budgets.get()).data).toMatchObject({ spentThisMonth: 2, unpricedCalls: 0 });

    await prices.put({ ...model, input: 1 });
    forgetSpendRefreshes();
    expect((await budgets.get()).data!.spentThisMonth).toBe(1);

    // With no price left to read the runs at, what they cost stays spent.
    await prices({ priceId: price.data!.id }).delete();
    forgetSpendRefreshes();
    expect((await budgets.get()).data).toMatchObject({ spentThisMonth: 1, unpricedCalls: 1 });
  });

  it('keeps budgets to the managers of the workspace and to its own teams', async () => {
    const { budgets, workspaceId } = await setup();
    const outsider = await signUpTestUser({ name: 'Outsider' });
    const asOutsider = authedApi(outsider.cookie);
    expect((await asOutsider.workspaces({ workspaceId }).budgets.get()).status).toBe(404);

    await createProject(asOutsider, { key: 'OUT', name: 'Outside' });
    const foreign = await teamOf(asOutsider, 'OUT');
    const res = await budgets.post({ scope: 'team', teamId: foreign, period: 'day', limit: 1 });
    expect(res.status).toBe(400);

    await budgets.post({ scope: 'workspace', period: 'day', limit: 1 });
    const twice = await budgets.post({ scope: 'workspace', period: 'day', limit: 2 });
    expect(twice.status).toBe(409);
  });
});
