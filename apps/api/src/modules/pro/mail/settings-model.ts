import { t } from 'elysia';

const Nullable = t.Union([t.String(), t.Null()]);
const engineId = t.String({ pattern: '^[A-Za-z0-9_-]{1,200}$' });

export const SettingsResponse = t.Object({
  mailbox: t.Object({
    id: t.String(),
    address: t.String(),
    displayName: Nullable,
    signature: Nullable,
    autoReply: t.Object({
      enabled: t.Boolean(),
      subject: t.String(),
      body: t.String(),
      // The formatted message, the first and last moment it answers, and whether it answers
      // only people you know.
      html: Nullable,
      start: Nullable,
      end: Nullable,
      contactsOnly: t.Boolean(),
    }),
  }),
  aliases: t.Array(t.Object({ id: t.String(), address: t.String() })),
  aliasDomains: t.Array(t.Object({ id: t.String(), hostname: t.String() })),
  preferences: t.Object({
    undoSendSeconds: t.Number(),
    spamProtection: t.Boolean(),
    trashDays: t.Union([t.Number(), t.Null()]),
    remoteContent: t.String(),
    fullAddresses: t.Boolean(),
  }),
  limits: t.Object({ attachmentMaxMb: t.Number() }),
});

export const mailboxBody = t.Object(
  {
    displayName: t.Optional(t.String({ maxLength: 100 })),
    signature: t.Optional(t.String({ maxLength: 10_000 })),
    autoReply: t.Optional(
      t.Object({
        enabled: t.Boolean(),
        subject: t.String({ maxLength: 200 }),
        body: t.String({ maxLength: 10_000 }),
        html: t.Optional(t.Union([t.String({ maxLength: 50_000 }), t.Null()])),
        start: t.Optional(t.Union([t.String({ format: 'date-time' }), t.Null()])),
        end: t.Optional(t.Union([t.String({ format: 'date-time' }), t.Null()])),
        contactsOnly: t.Optional(t.Boolean()),
      }),
    ),
  },
  { additionalProperties: false },
);

export const preferencesBody = t.Object(
  {
    undoSendSeconds: t.Optional(
      t.Union([t.Literal(0), t.Literal(5), t.Literal(10), t.Literal(15), t.Literal(30)]),
    ),
    spamProtection: t.Optional(t.Boolean()),
    trashDays: t.Optional(t.Union([t.Integer({ minimum: 1, maximum: 365 }), t.Null()])),
    remoteContent: t.Optional(
      t.Union([t.Literal('ask'), t.Literal('new_sender'), t.Literal('allow')]),
    ),
    fullAddresses: t.Optional(t.Boolean()),
  },
  { additionalProperties: false },
);

export const aliasBody = t.Object(
  { domainId: engineId, localPart: t.String({ pattern: '^[A-Za-z0-9._%+-]{1,64}$' }) },
  { additionalProperties: false },
);
export const aliasParams = t.Object({ aliasId: engineId });
export const AliasCreatedResponse = t.Object({ id: t.String() });
export const OkResponse = t.Object({ ok: t.Boolean() });

export const DomainListResponse = t.Array(
  t.Object({
    id: t.String(),
    hostname: t.String(),
    status: t.String(),
    receiving: t.String(),
    sending: t.String(),
    missingRouting: t.Array(t.String()),
    unchecked: t.Optional(t.Boolean()),
    checks: t.Array(
      t.Object({
        record: t.String(),
        label: t.String(),
        status: t.String(),
        found: t.Array(t.String()),
      }),
    ),
  }),
);

export const domainBody = t.Object(
  {
    hostname: t.String({
      pattern: '^\\s*([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}\\s*$',
      maxLength: 253,
    }),
  },
  { additionalProperties: false },
);
export const MailboxListResponse = t.Array(
  t.Object({
    id: t.String(),
    address: t.String(),
    displayName: Nullable,
    // The one this app is reading and writing as.
    current: t.Boolean(),
  }),
);
export const mailboxCreateBody = t.Object(
  {
    localPart: t.String({ pattern: '^[A-Za-z0-9._+-]{1,64}$' }),
    domainId: engineId,
    displayName: t.Optional(t.String({ maxLength: 100 })),
  },
  { additionalProperties: false },
);
export const MailboxCreatedResponse = t.Object({ id: t.String(), address: t.String() });
export const domainParams = t.Object({ domainId: engineId });
export const domainSetupBody = t.Object(
  {
    record: t.Union([t.Literal('mx'), t.Literal('spf'), t.Literal('dkim'), t.Literal('dmarc')]),
    replaceMx: t.Optional(t.Boolean()),
  },
  { additionalProperties: false },
);
export const DomainCreatedResponse = t.Object({ id: t.Union([t.String(), t.Null()]) });
