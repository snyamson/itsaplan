import { t } from 'elysia';

export const timeQuery = t.Object({
  days: t.Optional(
    t.Integer({
      minimum: 7,
      maximum: 365,
      description: 'How many days back to read. 30 when left out.',
    }),
  ),
});

export const TimeReportResponse = t.Object({
  days: t.Number(),
  completed: t.Number(),
  cycleTimeDays: t.Nullable(t.Number()),
  columns: t.Array(t.Object({ columnId: t.Number(), name: t.String(), days: t.Number() })),
  logged: t.Array(t.Object({ userId: t.String(), name: t.String(), minutes: t.Number() })),
});
