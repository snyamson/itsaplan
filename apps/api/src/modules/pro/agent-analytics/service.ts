import { db, agentRun, agentSchedule, user } from '@repo/db';
import { inArray, sql } from 'drizzle-orm';
import { workflow, workflowRun, workflowRunStep } from '@repo/db/schema/pro';
import { iso, num } from '#shared/lib';
import {
  analyticsWindow,
  ownPrices,
  tracedRuns,
  type AgentAnalyticsTotals,
  type AnalyticsScope,
  type AnalyticsWindow,
} from '#modules/agents/core/runtime/analytics';
import { estimateCost, longInputSizes } from '#modules/agents/core/runtime/model-pricing';
import { spansTableExists } from '#modules/agents/core/runtime/store';

// What the agent dashboard adds to the core's figures, over the same traces and window:
// spend split by who started a run, what triggered it, its schedule and its workflow, the
// tools the runs called, and how long the runs took.

// A chat carries the member who wrote, and a queued run its id, which names the person
// who mentioned the agent. A run with neither a trigger nor a run id is a chat.
function startedRuns(scope: AnalyticsScope, from: Date) {
  return sql`
    SELECT t.*,
           coalesce(t.metadata->>'trigger', 'chat') AS trigger,
           coalesce(t.metadata->>'userId', mention.requested_by_user_id) AS person_id,
           CASE WHEN t.metadata->>'scheduleId' ~ '^[0-9]+$'
                THEN (t.metadata->>'scheduleId')::int END AS schedule_id,
           (SELECT r.workflow_id
              FROM ${workflowRunStep} s
              JOIN ${workflowRun} r ON r.id = s.run_id
             WHERE s.agent_run_id = CASE WHEN t.metadata->>'runId' ~ '^[0-9]{1,9}$'
                                         THEN (t.metadata->>'runId')::int END
             LIMIT 1) AS workflow_id
      FROM (${tracedRuns(scope, from)}) t
      LEFT JOIN ${agentRun} mention
        ON t.metadata->>'trigger' = 'mention'
       AND mention.id = CASE WHEN t.metadata->>'runId' ~ '^[0-9]{1,9}$'
                             THEN (t.metadata->>'runId')::int END
  `;
}

type GroupRow = {
  trigger: string;
  person_id: string | null;
  schedule_id: number | null;
  workflow_id: number | null;
};
type RunsRow = GroupRow & { runs: number; errors: number };
type CallRow = GroupRow & {
  provider: string | null;
  model: string | null;
  calls: number;
  input_tokens: unknown;
  output_tokens: unknown;
  cache_read: unknown;
  cache_write: unknown;
};

const emptyTotals = (): AgentAnalyticsTotals => ({
  runs: 0,
  errors: 0,
  inputTokens: 0,
  outputTokens: 0,
  cost: null,
});

async function spend(scope: AnalyticsScope, from: Date) {
  const sizes = sql.join(
    longInputSizes().map((size) => sql`${size}`),
    sql`, `,
  );
  const [runs, calls, own] = await Promise.all([
    db.execute(sql`
      SELECT trigger, person_id, schedule_id, workflow_id,
             count(*)::int AS runs,
             count(*) FILTER (WHERE failed)::int AS errors
        FROM (${startedRuns(scope, from)}) runs
       GROUP BY 1, 2, 3, 4`),
    // Split by the long-input sizes a call reaches, as the core's dashboard prices them.
    db.execute(sql`
      WITH runs AS (${startedRuns(scope, from)})
      SELECT runs.trigger, runs.person_id, runs.schedule_id, runs.workflow_id,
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
       GROUP BY 1, 2, 3, 4, 5, 6, 7`),
    ownPrices(scope),
  ]);

  const people = new Map<string, AgentAnalyticsTotals>();
  const triggers = new Map<string, AgentAnalyticsTotals>();
  const schedules = new Map<number, AgentAnalyticsTotals>();
  const workflows = new Map<number, AgentAnalyticsTotals>();
  const entry = <K>(map: Map<K, AgentAnalyticsTotals>, key: K) => {
    const found = map.get(key) ?? emptyTotals();
    map.set(key, found);
    return found;
  };
  const entriesOf = (row: GroupRow) => [
    entry(triggers, row.trigger),
    ...(row.person_id ? [entry(people, row.person_id)] : []),
    ...(row.schedule_id != null ? [entry(schedules, row.schedule_id)] : []),
    ...(row.workflow_id != null ? [entry(workflows, row.workflow_id)] : []),
  ];

  for (const row of runs as unknown as RunsRow[]) {
    for (const totals of entriesOf(row)) {
      totals.runs += row.runs;
      totals.errors += row.errors;
    }
  }
  for (const row of calls as unknown as CallRow[]) {
    const usage = {
      inputTokens: num(row.input_tokens),
      outputTokens: num(row.output_tokens),
      cacheReadTokens: num(row.cache_read),
      cacheWriteTokens: num(row.cache_write),
    };
    const cost =
      row.provider && row.model
        ? estimateCost(row.provider, row.model, usage, row.calls, own)
        : null;
    for (const totals of entriesOf(row)) {
      totals.inputTokens += usage.inputTokens;
      totals.outputTokens += usage.outputTokens;
      if (cost != null) totals.cost = (totals.cost ?? 0) + cost;
    }
  }
  return { people, triggers, schedules, workflows };
}

async function toolCalls(scope: AnalyticsScope, from: Date) {
  const rows = await db.execute(sql`
    WITH runs AS (${tracedRuns(scope, from)})
    SELECT regexp_replace(
             coalesce(substring(s.name from '^(?:mcp_|provider_)?tool: ''([^'']*)'''), s.name),
             '^mcp__agent__', '') AS name,
           count(*)::int AS calls,
           count(*) FILTER (WHERE s.error IS NOT NULL)::int AS errors
      FROM mastra_ai_spans s
      JOIN runs ON runs.trace_id = s."traceId"
     WHERE s."spanType" IN ('tool_call', 'mcp_tool_call', 'provider_tool_call')
     GROUP BY 1
     ORDER BY calls DESC, 1
     LIMIT 20`);
  return rows as unknown as { name: string; calls: number; errors: number }[];
}

// Per day, or per hour on a window of a day, as the dashboard's other chart is grouped.
async function runTimes(scope: AnalyticsScope, { from, bucket }: AnalyticsWindow) {
  const rows = await db.execute(sql`
    SELECT date_trunc(${bucket}::text, started_at) AS day,
           count(*)::int AS runs,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) AS median_ms,
           percentile_cont(0.95) WITHIN GROUP (ORDER BY ms) AS p95_ms
      FROM (SELECT started_at, extract(epoch FROM ended_at - started_at) * 1000 AS ms
              FROM (${tracedRuns(scope, from)}) runs
             WHERE ended_at IS NOT NULL) timed
     GROUP BY 1
     ORDER BY 1`);
  return (
    rows as unknown as { day: unknown; runs: number; median_ms: unknown; p95_ms: unknown }[]
  ).map((row) => ({
    day: iso(new Date(String(row.day))),
    runs: row.runs,
    medianMs: Math.round(num(row.median_ms)),
    p95Ms: Math.round(num(row.p95_ms)),
  }));
}

const byCost = (a: AgentAnalyticsTotals, b: AgentAnalyticsTotals) =>
  (b.cost ?? 0) - (a.cost ?? 0) || b.runs - a.runs;

export async function getAgentBreakdown(scope: AnalyticsScope, days: number) {
  const window = analyticsWindow(days);
  const result = { from: iso(window.from), to: iso(window.to) };
  const empty = {
    ...result,
    people: [],
    triggers: [],
    schedules: [],
    workflows: [],
    tools: [],
    latency: [],
  };
  if (scope.teamIds.length === 0 || scope.projectIds?.length === 0) return empty;
  if (!(await spansTableExists())) return empty;

  const [{ people, triggers, schedules, workflows }, tools, latency] = await Promise.all([
    spend(scope, window.from),
    toolCalls(scope, window.from),
    runTimes(scope, window),
  ]);

  const personIds = [...people.keys()];
  const scheduleIds = [...schedules.keys()];
  const workflowIds = [...workflows.keys()];
  const [persons, scheduleRows, workflowRows] = await Promise.all([
    personIds.length
      ? db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, personIds))
      : [],
    scheduleIds.length
      ? db
          .select({ id: agentSchedule.id, name: agentSchedule.name })
          .from(agentSchedule)
          .where(inArray(agentSchedule.id, scheduleIds))
      : [],
    workflowIds.length
      ? db
          .select({ id: workflow.id, name: workflow.name })
          .from(workflow)
          .where(inArray(workflow.id, workflowIds))
      : [],
  ]);
  const nameOf = <K>(rows: { id: K; name: string }[]) =>
    new Map(rows.map((row) => [row.id, row.name]));
  const personName = nameOf(persons);
  const scheduleName = nameOf(scheduleRows);
  const workflowName = nameOf(workflowRows);

  // A deleted person or schedule keeps its figures under an empty name.
  return {
    ...result,
    people: [...people]
      .map(([userId, totals]) => ({ userId, name: personName.get(userId) ?? '', ...totals }))
      .sort(byCost),
    triggers: [...triggers].map(([trigger, totals]) => ({ trigger, ...totals })).sort(byCost),
    schedules: [...schedules]
      .map(([scheduleId, totals]) => ({
        scheduleId,
        name: scheduleName.get(scheduleId) ?? '',
        ...totals,
      }))
      .sort(byCost),
    workflows: [...workflows]
      .map(([workflowId, totals]) => ({
        workflowId,
        name: workflowName.get(workflowId) ?? '',
        ...totals,
      }))
      .sort(byCost),
    tools,
    latency,
  };
}
