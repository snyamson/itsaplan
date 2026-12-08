import { t } from 'elysia';
import { pageQueryFields, pageResponse } from '#shared/pagination';
import { EVENT_TYPES } from '../schedules/options';
import { MAX_STEPS } from './steps';

export const TRIGGERS = ['manual', 'cron', 'webhook', ...EVENT_TYPES];

const step = t.Object({
  agentId: t.Integer(),
  task: t.String({ minLength: 1, maxLength: 4000 }),
  backTo: t.Optional(
    t.Integer({
      minimum: 0,
      description: 'Makes this a reviewing step that can send the work back to that step.',
    }),
  ),
});

export const workflowBody = t.Object({
  name: t.String({ minLength: 1, maxLength: 120 }),
  steps: t.Array(step, { minItems: 1, maxItems: MAX_STEPS }),
  status: t.Union([t.Literal('active'), t.Literal('paused')]),
  trigger: t.String({ description: `One of ${TRIGGERS.join(', ')}.` }),
  cron: t.Optional(t.String({ maxLength: 120 })),
  options: t.Optional(t.Record(t.String(), t.Any())),
});

export const runBody = t.Object({
  issueId: t.Optional(t.Integer()),
  input: t.Optional(t.String({ maxLength: 10_000 })),
});

export const workflowParams = t.Object({ projectKey: t.String(), workflowId: t.Numeric() });
export const runParams = t.Object({ projectKey: t.String(), runId: t.Numeric() });
export const runPageQuery = t.Object(pageQueryFields);

const nullable = <T extends ReturnType<typeof t.String | typeof t.Number>>(schema: T) =>
  t.Union([schema, t.Null()]);

export const WorkflowResponse = t.Object({
  id: t.Number(),
  name: t.String(),
  steps: t.Array(step),
  status: t.String(),
  trigger: t.String(),
  cron: nullable(t.String()),
  options: t.Record(t.String(), t.Any()),
  nextRunAt: nullable(t.String()),
  // Present once, in the answer to the write that made the address.
  webhookUrl: t.Optional(t.String()),
});

export const RunResponse = t.Object({
  id: t.Number(),
  status: t.String(),
  trigger: t.String(),
  error: nullable(t.String()),
  issueId: nullable(t.Number()),
  startedByName: nullable(t.String()),
  tokens: t.Number(),
  createdAt: t.String(),
  finishedAt: nullable(t.String()),
});

export const RunPageResponse = pageResponse(RunResponse);

export const RunDetailResponse = t.Composite([
  RunResponse,
  t.Object({
    steps: t.Array(
      t.Object({
        id: t.Number(),
        stepIndex: t.Number(),
        agentName: nullable(t.String()),
        agentRunId: nullable(t.Number()),
        status: t.String(),
        got: t.String(),
        output: nullable(t.String()),
        tokens: t.Number(),
        createdAt: t.String(),
        finishedAt: nullable(t.String()),
      }),
    ),
  }),
]);

export const StartedRunResponse = t.Object({ runId: t.Number() });
