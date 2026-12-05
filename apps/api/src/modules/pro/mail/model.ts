import { t } from 'elysia';

export const linkMailBody = t.Object(
  { email: t.String({ format: 'email', maxLength: 254 }) },
  { additionalProperties: false },
);

export const MailLinkResponse = t.Object({ email: t.String() });

export const MailStatusResponse = t.Object({
  configured: t.Boolean(),
  linked: t.Union([MailLinkResponse, t.Null()]),
  reachable: t.Boolean(),
});

export const MailFolderListResponse = t.Object({
  address: t.String(),
  name: t.String(),
  folders: t.Array(
    t.Object({
      id: t.String(),
      name: t.String(),
      role: t.Union([t.String(), t.Null()]),
      unread: t.Number(),
      total: t.Number(),
    }),
  ),
});
