import { db, agentRun } from '@repo/db';
import { agentSpendRun } from '@repo/db/schema/pro';
import { sql } from 'drizzle-orm';
import { num } from '#shared/lib';
import { ownPrices, tracedRuns, workspaceScope } from '#modules/agents/core/runtime/analytics';
import { estimateCost, longInputSizes } from '#modules/agents/core/runtime/model-pricing';
import { spansTableExists } from '#modules/agents/core/runtime/store';

// Records what each run spent, read from its trace. A run still traced is priced again each
// time, so a corrected price reaches it; one whose trace was pruned keeps its figure.

const DAY_MS = 86_400_000;
const REFRESH_MS = 60_000;
// The recent runs are read at every refresh, and the whole of the longest period now and
// then, which is what applies a price changed since.
const FULL_REFRESH_MS = 10 * 60_000;
const LONGEST_PERIOD_DAYS = 31;
const INSERT_BATCH = 500;

type CallRow = {
  trace_id: string;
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

async function refresh(workspaceId: number, days: number): Promise<void> {
  const scope = await workspaceScope(workspaceId);
  if (scope.teamIds.length === 0 || !(await spansTableExists())) return;
  const from = new Date(Date.now() - days * DAY_MS);

  const sizes = sql.join(
    longInputSizes().map((size) => sql`${size}`),
    sql`, `,
  );
  // A run of several projects is charged to the first, so a trace is one row of the ledger.
  // The person is who the work is for, as runRefusal is told. The trace says so itself, and
  // one recorded before it did is read from the chat's caller or the queued run.
  const rows = (await db.execute(sql`
    WITH runs AS (
      SELECT t.trace_id, t.team_id, t.project_ids[1] AS project_id,
             (t.started_at AT TIME ZONE 'UTC')::date::text AS day,
             coalesce(t.metadata->>'initiatorUserId', t.metadata->>'userId',
                      r.requested_by_user_id) AS person_id
        FROM (${tracedRuns(scope, from)}) t
        LEFT JOIN ${agentRun} r
          ON r.id = CASE WHEN t.metadata->>'runId' ~ '^[0-9]{1,9}$'
                         THEN (t.metadata->>'runId')::int END
       WHERE cardinality(t.project_ids) > 0
    )
    SELECT runs.trace_id, runs.day, runs.team_id, runs.project_id, runs.person_id,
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
     GROUP BY 1, 2, 3, 4, 5, 6, 7, 8`)) as unknown as CallRow[];
  if (rows.length === 0) return;

  const own = await ownPrices(scope);
  const runs = new Map<string, typeof agentSpendRun.$inferInsert>();
  for (const row of rows) {
    const run = runs.get(row.trace_id) ?? {
      traceId: row.trace_id,
      workspaceId,
      day: row.day,
      teamId: row.team_id,
      projectId: row.project_id,
      userId: row.person_id ?? '',
      costUsd: 0,
      unpricedCalls: 0,
    };
    runs.set(row.trace_id, run);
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
    if (cost == null) run.unpricedCalls += row.calls;
    else run.costUsd += cost;
  }

  // In one order, so two refreshes at once do not deadlock on the rows they share.
  const values = [...runs.values()].sort((a, b) => a.traceId.localeCompare(b.traceId));
  for (let at = 0; at < values.length; at += INSERT_BATCH) {
    await db
      .insert(agentSpendRun)
      .values(values.slice(at, at + INSERT_BATCH))
      .onConflictDoUpdate({
        target: agentSpendRun.traceId,
        set: {
          // A call that has lost its price does not take back what was already spent.
          costUsd: sql`CASE WHEN excluded.unpriced_calls > 0
            THEN greatest(${agentSpendRun.costUsd}, excluded.cost_usd)
            ELSE excluded.cost_usd END`,
          unpricedCalls: sql`excluded.unpriced_calls`,
        },
        setWhere: sql`(${agentSpendRun.costUsd}, ${agentSpendRun.unpricedCalls})
          IS DISTINCT FROM (excluded.cost_usd, excluded.unpriced_calls)`,
      });
  }
}

const refreshed = new Map<number, { at: number; fullAt: number; done: Promise<void> }>();

// At most once a minute per workspace: it is asked before every run. Only the sweep reads
// the longest period again, so that no request waits for it a second time.
export function refreshSpend(workspaceId: number, sweeping = false): Promise<void> {
  const last = refreshed.get(workspaceId);
  const now = Date.now();
  const full = !last || (sweeping && now - last.fullAt >= FULL_REFRESH_MS);
  if (last && !full && now - last.at < REFRESH_MS) return last.done;
  const done = refresh(workspaceId, full ? LONGEST_PERIOD_DAYS : 2);
  refreshed.set(workspaceId, { at: now, fullAt: full ? now : last.fullAt, done });
  done.catch(() => {
    if (refreshed.get(workspaceId)?.done === done) refreshed.delete(workspaceId);
  });
  return done;
}

export function forgetSpendRefreshes(): void {
  refreshed.clear();
}
