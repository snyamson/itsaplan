import { db, getInstanceEmailConfig, project, team } from '@repo/db';
import { agentBudget, agentSpendRun } from '@repo/db/schema/pro';
import { hasEmailProvider } from '@repo/mailer';
import { and, asc, eq, gte, sql } from 'drizzle-orm';
import { HttpError, num } from '#shared/lib';
import { periodOf, type BudgetPeriod } from './period';
import { refreshSpend } from './spend';
import { highest, spentAgainst, WARN_AT } from './usage';

type Scope = 'workspace' | 'team' | 'project' | 'person';

export async function getBudgets(workspaceId: number) {
  await refreshSpend(workspaceId);
  const month = periodOf('month');
  const [rows, teams, projects, [totals], email] = await Promise.all([
    db
      .select()
      .from(agentBudget)
      .where(eq(agentBudget.workspaceId, workspaceId))
      .orderBy(asc(agentBudget.id)),
    db
      .select({ id: team.id, name: team.name })
      .from(team)
      .where(eq(team.workspaceId, workspaceId))
      .orderBy(asc(team.name)),
    db
      .select({ id: project.id, name: project.name })
      .from(project)
      .innerJoin(team, eq(team.id, project.teamId))
      .where(eq(team.workspaceId, workspaceId))
      .orderBy(asc(project.name)),
    db
      .select({
        cost: sql<number>`sum(${agentSpendRun.costUsd})`,
        unpriced: sql<number>`sum(${agentSpendRun.unpricedCalls})`,
      })
      .from(agentSpendRun)
      .where(and(eq(agentSpendRun.workspaceId, workspaceId), gte(agentSpendRun.day, month.start))),
    getInstanceEmailConfig(),
  ]);
  const nameIn = (list: { id: number; name: string }[], id: number | null) =>
    list.find((one) => one.id === id)?.name ?? null;

  const budgets = await Promise.all(
    rows.map(async (row) => {
      const period = row.period as BudgetPeriod;
      const { start, resetsAt } = periodOf(period);
      const byPerson = await spentAgainst(row, start);
      const spent = highest(byPerson);
      return {
        id: row.id,
        scope: row.scope as Scope,
        period,
        teamId: row.teamId,
        projectId: row.projectId,
        name: nameIn(teams, row.teamId) ?? nameIn(projects, row.projectId),
        limit: row.limitUsd,
        spent,
        over: [...byPerson.values()].filter((used) => used >= row.limitUsd).length,
        state:
          spent >= row.limitUsd
            ? ('spent' as const)
            : spent >= row.limitUsd * WARN_AT
              ? ('near' as const)
              : ('ok' as const),
        resetsAt,
      };
    }),
  );
  const spentThisMonth = num(totals?.cost);
  return {
    spentThisMonth,
    // Not from less than a day, which the first runs of a month would blow up.
    forecast: spentThisMonth / Math.max(month.elapsed, 1 / month.days),
    unpricedCalls: num(totals?.unpriced),
    emailReady: Boolean(email && hasEmailProvider(email)),
    budgets,
    teams,
    projects,
  };
}

export async function createBudget(
  workspaceId: number,
  input: {
    scope: Scope;
    period: BudgetPeriod;
    limit: number;
    teamId?: number;
    projectId?: number;
  },
) {
  const teamId = input.scope === 'team' ? (input.teamId ?? null) : null;
  const projectId = input.scope === 'project' ? (input.projectId ?? null) : null;
  if (input.scope === 'team') {
    const [found] = teamId
      ? await db
          .select({ id: team.id })
          .from(team)
          .where(and(eq(team.id, teamId), eq(team.workspaceId, workspaceId)))
      : [];
    if (!found) throw new HttpError(400, 'Choose a team of this workspace');
  }
  if (input.scope === 'project') {
    const [found] = projectId
      ? await db
          .select({ id: project.id })
          .from(project)
          .innerJoin(team, eq(team.id, project.teamId))
          .where(and(eq(project.id, projectId), eq(team.workspaceId, workspaceId)))
      : [];
    if (!found) throw new HttpError(400, 'Choose a project of this workspace');
  }
  const [created] = await db
    .insert(agentBudget)
    .values({
      workspaceId,
      scope: input.scope,
      teamId,
      projectId,
      period: input.period,
      limitUsd: input.limit,
    })
    .onConflictDoNothing()
    .returning({ id: agentBudget.id });
  if (!created) throw new HttpError(409, 'That budget already exists');
  return created;
}

const own = (workspaceId: number, budgetId: number) =>
  and(eq(agentBudget.id, budgetId), eq(agentBudget.workspaceId, workspaceId));

// A new limit is a new threshold, so the owner may be warned again.
export async function updateBudget(workspaceId: number, budgetId: number, limit: number) {
  const [updated] = await db
    .update(agentBudget)
    .set({ limitUsd: limit, warnedPeriod: null })
    .where(own(workspaceId, budgetId))
    .returning({ id: agentBudget.id });
  if (!updated) throw new HttpError(404, 'Budget not found');
  return updated;
}

export async function deleteBudget(workspaceId: number, budgetId: number): Promise<void> {
  const [deleted] = await db
    .delete(agentBudget)
    .where(own(workspaceId, budgetId))
    .returning({ id: agentBudget.id });
  if (!deleted) throw new HttpError(404, 'Budget not found');
}
