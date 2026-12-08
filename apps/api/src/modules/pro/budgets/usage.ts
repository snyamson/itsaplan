import { db } from '@repo/db';
import { agentBudget, agentSpendRun } from '@repo/db/schema/pro';
import { and, eq, gte, sql } from 'drizzle-orm';
import { num } from '#shared/lib';

export type Budget = typeof agentBudget.$inferSelect;

export const WARN_AT = 0.8;

// What was spent against a budget since `from`, per person: one entry with an empty id for
// a budget that is not about people.
export async function spentAgainst(budget: Budget, from: string): Promise<Map<string, number>> {
  const person = budget.scope === 'person';
  const key = person ? agentSpendRun.userId : sql<string>`''`;
  const rows = await db
    .select({ key, cost: sql<number>`sum(${agentSpendRun.costUsd})` })
    .from(agentSpendRun)
    .where(
      and(
        eq(agentSpendRun.workspaceId, budget.workspaceId),
        gte(agentSpendRun.day, from),
        budget.scope === 'team' ? eq(agentSpendRun.teamId, budget.teamId!) : undefined,
        budget.scope === 'project' ? eq(agentSpendRun.projectId, budget.projectId!) : undefined,
        person ? sql`${agentSpendRun.userId} <> ''` : undefined,
      ),
    )
    .groupBy(...(person ? [agentSpendRun.userId] : []));
  return new Map(rows.map((row) => [row.key, num(row.cost)]));
}

export const highest = (spent: Map<string, number>) => Math.max(0, ...spent.values());
