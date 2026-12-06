import { HttpError } from '#shared/lib';
import { engineJson, unavailable } from './engine';
import { readFolders, requireMailbox, type Mailbox } from './mailbox';

export interface MailboxInput {
  displayName?: string;
  signature?: string;
  autoReply?: {
    enabled: boolean;
    subject: string;
    body: string;
    html?: string | null;
    start?: string | null;
    end?: string | null;
    contactsOnly?: boolean;
  };
}

export interface PreferencesInput {
  undoSendSeconds?: number;
  spamProtection?: boolean;
  trashDays?: number | null;
  remoteContent?: string;
  fullAddresses?: boolean;
}

interface EngineMailbox {
  id: string;
  displayName: string | null;
  signature: string | null;
  autoReplyEnabled?: boolean | number | null;
  autoReplySubject?: string | null;
  autoReplyBody?: string | null;
  autoReplyHtml?: string | null;
  autoReplyStart?: string | null;
  autoReplyEnd?: string | null;
  autoReplyContactsOnly?: boolean | number | null;
}

const read = <T>(mailbox: Mailbox, path: string) =>
  engineJson<T>(mailbox.config, mailbox.userId, path);

const change = (mailbox: Mailbox, path: string, method: string, json: unknown) =>
  engineJson(mailbox.config, mailbox.userId, path, { method, json });

// The mailbox is always the one the engine says is the linked account's, never one named in
// a request.
async function linked(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId, address } = await readFolders(mailbox);
  return { mailbox, mailboxId, address, path: `/api/mailboxes/${encodeURIComponent(mailboxId)}` };
}

export async function readSettings(userId: string) {
  const { mailbox, mailboxId, address, path } = await linked(userId);
  const [boxes, aliases, compose, spam, trash, remote, recipients, policy] = await Promise.all([
    read<{ mailboxes: EngineMailbox[] }>(mailbox, '/api/mailboxes'),
    read<{
      aliases: { id: string; localPart: string; hostname: string }[];
      availableDomains: { id: string; hostname: string }[];
    }>(mailbox, `${path}/aliases`),
    read<{ undoSendSeconds: number }>(mailbox, '/api/settings/compose'),
    read<{ enabled: boolean }>(mailbox, '/api/settings/spam'),
    read<{ days: number | null }>(mailbox, '/api/settings/trash-retention'),
    read<{ mode: string }>(mailbox, '/api/settings/remote-content'),
    read<{ enabled: boolean }>(mailbox, '/api/settings/recipient-addresses'),
    read<{ maxMb: number }>(mailbox, '/api/attachment-policy'),
  ]);
  const own = boxes.mailboxes.find((box) => box.id === mailboxId);
  if (!own) throw unavailable();
  return {
    mailbox: {
      id: mailboxId,
      address,
      displayName: own.displayName ?? null,
      signature: own.signature ?? null,
      autoReply: {
        enabled: !!own.autoReplyEnabled,
        subject: own.autoReplySubject ?? '',
        body: own.autoReplyBody ?? '',
        html: own.autoReplyHtml ?? null,
        start: own.autoReplyStart ?? null,
        end: own.autoReplyEnd ?? null,
        contactsOnly: !!own.autoReplyContactsOnly,
      },
    },
    aliases: aliases.aliases.map((alias) => ({
      id: alias.id,
      address: `${alias.localPart}@${alias.hostname}`,
    })),
    aliasDomains: aliases.availableDomains,
    preferences: {
      undoSendSeconds: compose.undoSendSeconds,
      spamProtection: spam.enabled,
      trashDays: trash.days ?? null,
      remoteContent: remote.mode,
      fullAddresses: recipients.enabled,
    },
    limits: { attachmentMaxMb: policy.maxMb },
  };
}

export async function updateMailbox(userId: string, input: MailboxInput): Promise<void> {
  const { displayName, signature, autoReply } = input;
  const body = {
    ...(displayName !== undefined ? { displayName } : {}),
    // An empty signature is no signature.
    ...(signature !== undefined ? { signature: signature.trim() ? signature : null } : {}),
    ...(autoReply
      ? {
          autoReplyEnabled: autoReply.enabled,
          autoReplySubject: autoReply.subject,
          autoReplyBody: autoReply.body,
          ...(autoReply.html !== undefined ? { autoReplyHtml: autoReply.html } : {}),
          ...(autoReply.start !== undefined ? { autoReplyStart: autoReply.start } : {}),
          ...(autoReply.end !== undefined ? { autoReplyEnd: autoReply.end } : {}),
          ...(autoReply.contactsOnly !== undefined
            ? { autoReplyContactsOnly: autoReply.contactsOnly }
            : {}),
        }
      : {}),
  };
  if (!Object.keys(body).length) throw new HttpError(400, 'Nothing to change');
  if (
    autoReply?.start &&
    autoReply.end &&
    Date.parse(autoReply.end) < Date.parse(autoReply.start)
  ) {
    throw new HttpError(400, 'The last day is before the first day');
  }
  const { mailbox, path } = await linked(userId);
  await change(mailbox, path, 'PATCH', body);
}

export async function updatePreferences(userId: string, input: PreferencesInput): Promise<void> {
  const steps: [path: string, body: unknown][] = [];
  if (input.undoSendSeconds !== undefined) {
    steps.push(['/api/settings/compose', { undoSendSeconds: input.undoSendSeconds }]);
  }
  if (input.spamProtection !== undefined) {
    steps.push(['/api/settings/spam', { enabled: input.spamProtection }]);
  }
  if (input.trashDays !== undefined) {
    steps.push(['/api/settings/trash-retention', { days: input.trashDays }]);
  }
  if (input.remoteContent !== undefined) {
    steps.push(['/api/settings/remote-content', { mode: input.remoteContent }]);
  }
  if (input.fullAddresses !== undefined) {
    steps.push(['/api/settings/recipient-addresses', { enabled: input.fullAddresses }]);
  }
  if (!steps.length) throw new HttpError(400, 'Nothing to change');
  const { mailbox } = await linked(userId);
  for (const [path, body] of steps) await change(mailbox, path, 'PATCH', body);
}

export async function addAlias(userId: string, input: { domainId: string; localPart: string }) {
  const { mailbox, path } = await linked(userId);
  const created = await engineJson<{ id?: string }>(
    mailbox.config,
    mailbox.userId,
    `${path}/aliases`,
    {
      method: 'POST',
      json: { domainId: input.domainId, localPart: input.localPart.toLowerCase() },
    },
  );
  return { id: created.id ?? '' };
}

export async function removeAlias(userId: string, aliasId: string): Promise<void> {
  const { mailbox, path } = await linked(userId);
  await engineJson(
    mailbox.config,
    mailbox.userId,
    `${path}/aliases?aliasId=${encodeURIComponent(aliasId)}`,
    { method: 'DELETE' },
  );
}
