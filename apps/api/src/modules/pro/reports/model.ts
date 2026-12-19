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

export const compareQuery = t.Object({
  days: t.Optional(
    t.Integer({
      minimum: 7,
      maximum: 365,
      description: 'How many days back to read. 30 if left out.',
    }),
  ),
  source: t.Optional(
    t.String({
      minLength: 1,
      maxLength: 50,
      description:
        "Only the issues of one source: a repository host, 'form', or 'none' for those made here.",
    }),
  ),
});

export const CompareResponse = t.Object({
  days: t.Number(),
  projects: t.Array(
    t.Object({
      projectId: t.Number(),
      ref: t.String(),
      key: t.String(),
      name: t.String(),
      teamId: t.Number(),
      team: t.String(),
      open: t.Number(),
      inProgress: t.Number(),
      overdue: t.Number(),
      created: t.Number(),
      closed: t.Number(),
    }),
  ),
  sources: t.Array(t.Object({ source: t.Nullable(t.String()), issues: t.Number() })),
});
