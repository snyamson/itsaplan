import { t } from 'elysia';

export const FOLDER_ID = '^[A-Za-z0-9_~-]{1,200}$';

export const listMessagesQuery = t.Object({
  folder: t.Optional(t.String({ pattern: FOLDER_ID })),
  q: t.Optional(t.String({ maxLength: 200 })),
  cursor: t.Optional(t.String({ pattern: '^[0-9]{1,7}$' })),
});

export const threadParams = t.Object({ threadId: t.String({ minLength: 1, maxLength: 300 }) });

export const attachmentParams = t.Object({
  blobId: t.String({ pattern: '^att~[A-Za-z0-9_-]{1,200}$' }),
});

export const attachmentQuery = t.Object({ name: t.String({ minLength: 1, maxLength: 255 }) });

const Address = t.Object({ name: t.Union([t.String(), t.Null()]), email: t.String() });
const Nullable = t.Union([t.String(), t.Null()]);

const summary = {
  id: t.String(),
  threadId: t.String(),
  from: t.Union([Address, t.Null()]),
  to: t.Array(Address),
  subject: t.String(),
  preview: t.String(),
  receivedAt: t.String(),
  unread: t.Boolean(),
  starred: t.Boolean(),
  hasAttachment: t.Boolean(),
};

export const MailMessagePageResponse = t.Object({
  items: t.Array(t.Object(summary)),
  nextCursor: Nullable,
});

export const MailThreadResponse = t.Object({
  messages: t.Array(
    t.Object({
      ...summary,
      cc: t.Array(Address),
      bcc: t.Array(Address),
      replyTo: t.Array(Address),
      messageId: Nullable,
      references: t.Array(t.String()),
      folder: Nullable,
      draft: t.Boolean(),
      html: Nullable,
      text: Nullable,
      attachments: t.Array(
        t.Object({
          blobId: t.String(),
          name: t.String(),
          type: t.String(),
          size: t.Number(),
          inlineCid: Nullable,
        }),
      ),
    }),
  ),
});
