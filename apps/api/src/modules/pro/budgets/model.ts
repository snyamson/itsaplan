import { t } from 'elysia';

const scope = t.Union([
  t.Literal('workspace'),
  t.Literal('team'),
  t.Literal('project'),
  t.Literal('person'),
]);
const period = t.Union([t.Literal('day'), t.Literal('week'), t.Literal('month')]);
const limit = t.Number({ exclusiveMinimum: 0, maximum: 1_000_000, description: 'US dollars.' });
const named = t.Object({ id: t.Number(), name: t.String() });

export const createBudgetBody = t.Object({
  scope,
  period,
  limit,
  teamId: t.Optional(t.Number()),
  projectId: t.Optional(t.Number()),
});

export const updateBudgetBody = t.Object({ limit });

export const budgetParams = t.Object({ workspaceId: t.Numeric(), budgetId: t.Numeric() });

export const BudgetIdResponse = t.Object({ id: t.Number() });

export const BudgetsResponse = t.Object({
  spentThisMonth: t.Number(),
  forecast: t.Number(),
  unpricedCalls: t.Number(),
  emailReady: t.Boolean(),
  budgets: t.Array(
    t.Object({
      id: t.Number(),
      scope,
      period,
      teamId: t.Nullable(t.Number()),
      projectId: t.Nullable(t.Number()),
      name: t.Nullable(t.String()),
      limit: t.Number(),
      spent: t.Number(),
      over: t.Number(),
      state: t.Union([t.Literal('ok'), t.Literal('near'), t.Literal('spent')]),
      resetsAt: t.String(),
    }),
  ),
  teams: t.Array(named),
  projects: t.Array(named),
});
