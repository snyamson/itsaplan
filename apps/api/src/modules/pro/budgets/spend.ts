import { db, agentRun } from '@repo/db';
import { agentSpendDay } from '@repo/db/schema/pro';
import { eq, max, sql } from 'drizzle-orm';
import { num } from '#shared/lib';
import { ownPrices, tracedRuns, workspaceScope } from '#modules/agents/core/runtime/analytics';
import { estimateCost, longInputSizes } from '#modules/agents/core/runtime/model-pricing';
import { spansTableExists } from '#modules/agents/core/runtime/store';

// Totals the traces into agent_spend_day. A day is rewritten from what its traces say, and
// never downwards, since some of them may already have been pruned.

const DAY_MS = 86_400_000;
const REFRESH_MS = 60_000;
// The longest period a budget has.
const FIRST_LOOK_BACK_DAYS = 31;

type CallRow = {
  day: string;
  team_id: number;
  project_id: number;
  person_id: string | null;
  provider: string | null;
  model: string | null;
  calls: number;
  input_tokens: unknown;
  output_tokens: unknown;
  cache_read: unknown;
  cache_write: unknown;
};

async function refresh(workspaceId: number): Promise<void> {
  const scope = await workspaceScope(workspaceId);
  if (scope.teamIds.length === 0 || !(await spansTableExists())) return;

  const [last] = await db
    .select({ day: max(agentSpendDay.day) })
    .from(agentSpendDay)
    .where(eq(agentSpendDay.workspaceId, workspaceId));
  const earliest = Date.now() - FIRST_LOOK_BACK_DAYS * DAY_MS;
  const from = new Date(last?.day ? Math.max(Date.parse(last.day) - DAY_MS, earliest) : earliest);

  const sizes = sql.join(
    longInputSizes().map((size) => sql`${size}`),
    sql`, `,
  );
  // The person is who the work is for, as runRefusal is told: the member of a chat, or
  // whoever a queued run was requested for.
  const rows = (await db.execute(sql`
    WITH runs AS (
      SELECT t.trace_id, t.team_id, t.project_id,
             (t.started_at AT TIME ZONE 'UTC')::date::text AS day,
             coalesce(t.metadata->>'userId', r.requested_by_user_id) AS person_id
        FROM (${tracedRuns(scope, from)}) t
        LEFT JOIN ${agentRun} r
          ON r.id = CASE WHEN t.metadata->>'runId' ~ '^[0-9]{1,9}$'
                         THEN (t.metadata->>'runId')::int END
       WHERE t.project_id IS NOT NULL
    )
    SELECT runs.day, runs.team_id, runs.project_id, runs.person_id,
           s.attributes->>'provider' AS provider,
           s.attributes->>'model' AS model,
           (SELECT count(*) FROM unnest(ARRAY[${sizes}]::bigint[]) AS size
             WHERE size <= (s.attributes->'usage'->>'inputTokens')::bigint)::int AS input_band,
           count(*)::int AS calls,
           coalesce(sum((s.attributes->'usage'->>'inputTokens')::bigint), 0) AS input_tokens,
           coalesce(sum((s.attributes->'usage'->>'outputTokens')::bigint), 0) AS output_tokens,
           coalesce(sum((s.attributes->'usage'->'inputDetails'->>'cacheRead')::bigint), 0)
             AS cache_read,
           coalesce(sum((s.attributes->'usage'->'inputDetails'->>'cacheWrite')::bigint), 0)
             AS cache_write
      FROM mastra_ai_spans s
      JOIN runs ON runs.trace_id = s."traceId"
     WHERE s."spanType" = 'model_inference'
     GROUP BY 1, 2, 3, 4, 5, 6, 7`)) as unknown as CallRow[];
  if (rows.length === 0) return;

  const own = await ownPrices(scope);
  const totals = new Map<string, typeof agentSpendDay.$inferInsert>();
  for (const row of rows) {
    const userId = row.person_id ?? '';
    const key = [row.day, row.team_id, row.project_id, userId].join('|');
    const total = totals.get(key) ?? {
      workspaceId,
      day: row.day,
      teamId: row.team_id,
      projectId: row.project_id,
      userId,
      costUsd: 0,
      unpricedCalls: 0,
    };
    totals.set(key, total);
    const cost =
      row.provider && row.model
        ? estimateCost(
            row.provider,
            row.model,
            {
              inputTokens: num(row.input_tokens),
              outputTokens: num(row.output_tokens),
              cacheReadTokens: num(row.cache_read),
              cacheWriteTokens: num(row.cache_write),
            },
            row.calls,
            own,
          )
        : null;
    if (cost == null) total.unpricedCalls += row.calls;
    else total.costUsd += cost;
  }

  await db
    .insert(agentSpendDay)
    .values([...totals.values()])
    .onConflictDoUpdate({
      target: [
        agentSpendDay.workspaceId,
        agentSpendDay.day,
        agentSpendDay.teamId,
        agentSpendDay.projectId,
        agentSpendDay.userId,
      ],
      set: {
        costUsd: sql`greatest(${agentSpendDay.costUsd}, excluded.cost_usd)`,
        // A price set since lowers the count, so this one follows the traces.
        unpricedCalls: sql`excluded.unpriced_calls`,
      },
    });
}

const refreshed = new Map<number, { at: number; done: Promise<void> }>();

// At most once a minute per workspace: it is asked before every run.
export function refreshSpend(workspaceId: number): Promise<void> {
  const last = refreshed.get(workspaceId);
  if (last && Date.now() - last.at < REFRESH_MS) return last.done;
  const done = refresh(workspaceId);
  refreshed.set(workspaceId, { at: Date.now(), done });
  done.catch(() => refreshed.delete(workspaceId));
  return done;
}

export function forgetSpendRefreshes(): void {
  refreshed.clear();
}
