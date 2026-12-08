import { t } from 'elysia';

const totals = {
  runs: t.Number(),
  errors: t.Number(),
  inputTokens: t.Number(),
  outputTokens: t.Number(),
  cost: t.Nullable(t.Number()),
};

export const AgentBreakdownResponse = t.Object({
  from: t.String(),
  to: t.String(),
  people: t.Array(t.Object({ userId: t.String(), name: t.String(), ...totals })),
  triggers: t.Array(t.Object({ trigger: t.String(), ...totals })),
  schedules: t.Array(t.Object({ scheduleId: t.Number(), name: t.String(), ...totals })),
  workflows: t.Array(t.Object({ workflowId: t.Number(), name: t.String(), ...totals })),
  tools: t.Array(t.Object({ name: t.String(), calls: t.Number(), errors: t.Number() })),
  latency: t.Array(
    t.Object({
      day: t.String(),
      runs: t.Number(),
      medianMs: t.Number(),
      p95Ms: t.Number(),
    }),
  ),
});
