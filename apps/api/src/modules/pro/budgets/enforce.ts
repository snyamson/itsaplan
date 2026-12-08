import { db, team, user, workspaceManager } from '@repo/db';
import { agentBudget } from '@repo/db/schema/pro';
import { and, eq, isNull, ne, or } from 'drizzle-orm';
import type { InternalWork } from '#modules/agents/core/run-refusal';
import { periodOf, type BudgetPeriod } from './period';
import { refreshSpend } from './spend';
import { highest, spentAgainst, WARN_AT, type Budget } from './usage';

const COVERS: Record<string, string> = {
  workspace: 'The AI budget of this workspace',
  team: 'The AI budget of this team',
  project: 'The AI budget of this project',
  person: 'Your AI budget',
};

function applies(budget: Budget, work: InternalWork): boolean {
  if (budget.scope === 'team') return budget.teamId === work.teamId;
  if (budget.scope === 'project') return budget.projectId === work.projectId;
  if (budget.scope === 'person') return work.userId !== null;
  return true;
}

async function refusalOf(work: InternalWork): Promise<string | null> {
  const [owner] = await db
    .select({ workspaceId: team.workspaceId })
    .from(team)
    .where(eq(team.id, work.teamId));
  if (!owner) return null;
  const budgets = (
    await db.select().from(agentBudget).where(eq(agentBudget.workspaceId, owner.workspaceId))
  ).filter((budget) => applies(budget, work));
  if (budgets.length === 0) return null;

  await refreshSpend(owner.workspaceId);
  for (const budget of budgets) {
    const period = budget.period as BudgetPeriod;
    const spent = await spentAgainst(budget, periodOf(period).start);
    const used = spent.get(budget.scope === 'person' ? work.userId! : '') ?? 0;
    if (used >= budget.limitUsd) {
      return (
        `${COVERS[budget.scope]} for this ${period} is spent. Agents start new runs again ` +
        'when it resets, or when a workspace owner or admin raises it.'
      );
    }
  }
  return null;
}

// A budget is the owner's choice and a fault here is not: a check that fails lets the run
// start rather than stopping every agent.
export async function budgetRefusal(work: InternalWork): Promise<string | null> {
  try {
    return await refusalOf(work);
  } catch (error) {
    console.error('[budgets] could not check the budgets, letting the run start:', error);
    return null;
  }
}

export interface BudgetWarning {
  to: string;
  workspaceId: number;
  scope: string;
  teamId: number | null;
  projectId: number | null;
  period: BudgetPeriod;
  spent: number;
  limit: number;
}

// Whether the warning went out; one that did not is tried again on the next sweep.
type Send = (warning: BudgetWarning) => Promise<boolean>;

async function warn(budget: Budget, send: Send): Promise<void> {
  const period = budget.period as BudgetPeriod;
  const { start } = periodOf(period);
  if (budget.warnedPeriod === start) return;
  const spent = highest(await spentAgainst(budget, start));
  if (spent < budget.limitUsd * WARN_AT) return;

  const [owner] = await db
    .select({ email: user.email })
    .from(workspaceManager)
    .innerJoin(user, eq(user.id, workspaceManager.userId))
    .where(
      and(eq(workspaceManager.workspaceId, budget.workspaceId), eq(workspaceManager.role, 'owner')),
    );
  if (!owner) return;

  // Claimed before sending, so two api instances sweeping at once send one warning.
  const claimed = await db
    .update(agentBudget)
    .set({ warnedPeriod: start })
    .where(
      and(
        eq(agentBudget.id, budget.id),
        or(isNull(agentBudget.warnedPeriod), ne(agentBudget.warnedPeriod, start)),
      ),
    )
    .returning({ id: agentBudget.id });
  if (claimed.length === 0) return;

  let sent = false;
  try {
    sent = await send({
      to: owner.email,
      workspaceId: budget.workspaceId,
      scope: budget.scope,
      teamId: budget.teamId,
      projectId: budget.projectId,
      period,
      spent,
      limit: budget.limitUsd,
    });
  } finally {
    if (!sent) {
      await db.update(agentBudget).set({ warnedPeriod: null }).where(eq(agentBudget.id, budget.id));
    }
  }
}

// Totals the spend of every workspace with a budget and warns its owner. Run on a timer, so
// the warning does not wait for the next run to be asked about.
export async function sweepBudgets(send: Send): Promise<void> {
  const budgets = await db.select().from(agentBudget);
  for (const workspaceId of new Set(budgets.map((budget) => budget.workspaceId))) {
    try {
      await refreshSpend(workspaceId, true);
    } catch (error) {
      console.error(`[budgets] sweep of workspace ${workspaceId} failed:`, error);
      continue;
    }
    for (const budget of budgets.filter((one) => one.workspaceId === workspaceId)) {
      await warn(budget, send).catch((error) =>
        console.error(`[budgets] warning for budget ${budget.id} failed:`, error),
      );
    }
  }
}
