import { db } from '@repo/db';
import { agentBudget, agentSpendDay } from '@repo/db/schema/pro';
import { and, eq, gte, sql } from 'drizzle-orm';
import { num } from '#shared/lib';

export type Budget = typeof agentBudget.$inferSelect;

export const WARN_AT = 0.8;

// What was spent against a budget since `from`, per person: one entry with an empty id for
// a budget that is not about people.
export async function spentAgainst(budget: Budget, from: string): Promise<Map<string, number>> {
  const person = budget.scope === 'person';
  const key = person ? agentSpendDay.userId : sql<string>`''`;
  const rows = await db
    .select({ key, cost: sql<number>`sum(${agentSpendDay.costUsd})` })
    .from(agentSpendDay)
    .where(
      and(
        eq(agentSpendDay.workspaceId, budget.workspaceId),
        gte(agentSpendDay.day, from),
        budget.scope === 'team' ? eq(agentSpendDay.teamId, budget.teamId!) : undefined,
        budget.scope === 'project' ? eq(agentSpendDay.projectId, budget.projectId!) : undefined,
        person ? sql`${agentSpendDay.userId} <> ''` : undefined,
      ),
    )
    .groupBy(...(person ? [agentSpendDay.userId] : []));
  return new Map(rows.map((row) => [row.key, num(row.cost)]));
}

export const highest = (spent: Map<string, number>) => Math.max(0, ...spent.values());
