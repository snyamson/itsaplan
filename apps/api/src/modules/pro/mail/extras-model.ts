import { t } from 'elysia';

const engineId = t.String({ pattern: '^[A-Za-z0-9_-]{1,200}$' });
const Nullable = t.Union([t.String(), t.Null()]);

export const snoozeBody = t.Object(
  {
    ids: t.Array(t.String({ minLength: 1, maxLength: 300 }), { minItems: 1, maxItems: 100 }),
    until: t.String({ maxLength: 40 }),
  },
  { additionalProperties: false },
);
export const unsnoozeBody = t.Object(
  { ids: t.Array(t.String({ minLength: 1, maxLength: 300 }), { minItems: 1, maxItems: 100 }) },
  { additionalProperties: false },
);
export const SnoozeResponse = t.Object({ done: t.Array(t.String()), failed: t.Array(t.String()) });
export const SnoozedListResponse = t.Array(
  t.Object({
    id: t.String(),
    threadId: Nullable,
    from: t.String(),
    subject: t.String(),
    preview: t.String(),
    until: Nullable,
  }),
);

export const FollowUpListResponse = t.Array(
  t.Object({
    id: t.String(),
    messageId: t.String(),
    subject: t.String(),
    to: t.String(),
    sentAt: t.String(),
    dueAt: t.String(),
  }),
);
export const followUpParams = t.Object({ followUpId: engineId });
export const followUpBody = t.Object(
  {
    action: t.Union([t.Literal('dismiss'), t.Literal('snooze')]),
    days: t.Optional(t.Integer({ minimum: 1, maximum: 30 })),
  },
  { additionalProperties: false },
);

export const TemplateListResponse = t.Array(
  t.Object({ id: t.String(), title: t.String(), text: t.String() }),
);
export const templateBody = t.Object(
  {
    title: t.String({ minLength: 1, maxLength: 200 }),
    text: t.String({ minLength: 1, maxLength: 50_000 }),
  },
  { additionalProperties: false },
);
export const templateParams = t.Object({ templateId: engineId });
export const TemplateCreatedResponse = t.Object({ id: t.String() });
