import { t } from 'elysia';

// The engine's ids. Anything else could not name one of its records.
const engineId = t.String({ pattern: '^[A-Za-z0-9_-]{1,200}$' });

export const draftBody = t.Object(
  {
    to: t.Optional(t.String({ maxLength: 5000 })),
    cc: t.Optional(t.String({ maxLength: 5000 })),
    bcc: t.Optional(t.String({ maxLength: 5000 })),
    subject: t.Optional(t.String({ maxLength: 500 })),
    html: t.Optional(t.String({ maxLength: 2_000_000 })),
    text: t.Optional(t.String({ maxLength: 2_000_000 })),
    inReplyTo: t.Optional(t.String({ maxLength: 998 })),
    references: t.Optional(t.Array(t.String({ maxLength: 998 }), { maxItems: 50 })),
    threadId: t.Optional(t.String({ maxLength: 998 })),
    forwardOf: t.Optional(engineId),
  },
  { additionalProperties: false },
);

export const draftParams = t.Object({ draftId: engineId });
export const draftFileParams = t.Object({ draftId: engineId, attachmentId: engineId });
export const draftFileBody = t.Object({ file: t.File() });
export const scheduledParams = t.Object({ messageId: engineId });
export const sendBody = t.Object(
  {
    draftId: engineId,
    scheduledAt: t.Optional(t.String({ maxLength: 40 })),
    // Remind me if nobody has replied after this many days.
    followUpDays: t.Optional(t.Integer({ minimum: 1, maximum: 30 })),
  },
  { additionalProperties: false },
);

const File = t.Object({ id: t.String(), name: t.String(), type: t.String(), size: t.Number() });
const Nullable = t.Union([t.String(), t.Null()]);

export const DraftFileListResponse = t.Array(File);
export const DraftCreatedResponse = t.Object({ id: t.String(), attachments: t.Array(File) });
export const DraftIdResponse = t.Object({ id: t.String() });
export const DraftResponse = t.Object({
  id: t.String(),
  to: t.String(),
  cc: t.String(),
  bcc: t.String(),
  subject: t.String(),
  html: t.String(),
  text: t.String(),
  inReplyTo: Nullable,
  references: t.Array(t.String()),
  threadId: Nullable,
  attachments: t.Array(File),
});
export const MailSentResponse = t.Object({
  id: t.String(),
  scheduled: t.Boolean(),
  // How long the send can still be undone, when the engine is holding it.
  undoMs: t.Optional(t.Number()),
});
export const ScheduledListResponse = t.Array(
  t.Object({ id: t.String(), to: t.String(), subject: t.String(), scheduledAt: Nullable }),
);
