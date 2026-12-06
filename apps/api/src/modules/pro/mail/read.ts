import { HttpError } from '#shared/lib';
import { jmapRequest, unavailable } from './engine';
import { requireMailbox } from './mailbox';

const PAGE_SIZE = 50;
const MAX_BODY_BYTES = 2_000_000;
const SUMMARY = [
  'id',
  'threadId',
  'from',
  'to',
  'subject',
  'preview',
  'receivedAt',
  'keywords',
  'hasAttachment',
];
const FULL = [
  ...SUMMARY,
  'cc',
  'bcc',
  'replyTo',
  'messageId',
  'references',
  'mailboxIds',
  'htmlBody',
  'textBody',
  'bodyValues',
  'attachments',
];

interface Address {
  name?: string | null;
  email: string;
}

interface Part {
  partId?: string | null;
  type: string;
}

interface Email {
  id: string;
  threadId: string;
  from: Address[] | null;
  to: Address[] | null;
  cc?: Address[] | null;
  bcc?: Address[] | null;
  replyTo?: Address[] | null;
  subject: string | null;
  preview: string | null;
  receivedAt: string;
  keywords: Record<string, boolean>;
  hasAttachment: boolean;
  messageId?: string[] | null;
  references?: string[] | null;
  mailboxIds?: Record<string, boolean>;
  htmlBody?: Part[];
  textBody?: Part[];
  bodyValues?: Record<string, { value: string }>;
  attachments?: {
    blobId: string;
    name: string | null;
    type: string;
    size: number;
    cid: string | null;
  }[];
}

const addresses = (list: Address[] | null | undefined) =>
  (list ?? []).map(({ name, email }) => ({ name: name ?? null, email }));

const summary = (email: Email) => ({
  id: email.id,
  threadId: email.threadId,
  from: addresses(email.from)[0] ?? null,
  to: addresses(email.to),
  subject: email.subject ?? '',
  preview: email.preview ?? '',
  receivedAt: email.receivedAt,
  unread: !email.keywords.$seen,
  starred: !!email.keywords.$flagged,
  hasAttachment: email.hasAttachment,
});

// The engine offers the other kind of body where one is missing, so the type decides.
function body(email: Email, parts: Part[] | undefined, type: string): string | null {
  const part = parts?.find((candidate) => candidate.type === type);
  return (part?.partId && email.bodyValues?.[part.partId]?.value) || null;
}

const message = (email: Email) => ({
  ...summary(email),
  cc: addresses(email.cc),
  bcc: addresses(email.bcc),
  replyTo: addresses(email.replyTo),
  messageId: email.messageId?.[0] ?? null,
  references: email.references ?? [],
  folder: Object.keys(email.mailboxIds ?? {})[0] ?? null,
  draft: !!email.keywords.$draft,
  html: body(email, email.htmlBody, 'text/html'),
  text: body(email, email.textBody, 'text/plain'),
  attachments: (email.attachments ?? []).map((file) => ({
    blobId: file.blobId,
    name: file.name || 'attachment',
    type: file.type,
    size: file.size,
    inlineCid: file.cid,
  })),
});

export async function listMessages(
  userId: string,
  input: { folder?: string; q?: string; cursor?: string },
) {
  const mailbox = await requireMailbox(userId);
  const term = input.q?.trim();
  const position = Number(input.cursor ?? 0);
  // A search covers the whole mailbox, whichever folder is open.
  // "Starred" is every starred message of the address, not a folder of the engine.
  const filter = term
    ? { text: term }
    : input.folder === 'starred'
      ? { hasKeyword: '$flagged' }
      : input.folder
        ? { inMailbox: input.folder }
        : null;
  const [query, found] = (await jmapRequest(mailbox.config, mailbox.userId, [
    [
      'Email/query',
      {
        filter,
        sort: [{ property: 'receivedAt', isAscending: false }],
        collapseThreads: true,
        position,
        limit: PAGE_SIZE,
        calculateTotal: true,
      },
    ],
    [
      'Email/get',
      { '#ids': { resultOf: '0', name: 'Email/query', path: '/ids' }, properties: SUMMARY },
    ],
  ])) as [{ ids: string[]; total: number }, { list: Email[] }];
  if (!Array.isArray(query.ids) || !Array.isArray(found.list)) throw unavailable();
  const byId = new Map(found.list.map((email) => [email.id, email]));
  const next = position + query.ids.length;
  return {
    items: query.ids.flatMap((id) => (byId.has(id) ? [summary(byId.get(id)!)] : [])),
    nextCursor: query.ids.length && next < query.total ? String(next) : null,
  };
}

export async function getThread(userId: string, threadId: string) {
  const mailbox = await requireMailbox(userId);
  const [thread, found] = (await jmapRequest(mailbox.config, mailbox.userId, [
    ['Thread/get', { ids: [threadId] }],
    [
      'Email/get',
      {
        '#ids': { resultOf: '0', name: 'Thread/get', path: '/list/*/emailIds' },
        properties: FULL,
        fetchTextBodyValues: true,
        fetchHTMLBodyValues: true,
        maxBodyValueBytes: MAX_BODY_BYTES,
      },
    ],
  ])) as [{ list: { emailIds: string[] }[] }, { list: Email[] }];
  const ids = thread.list?.[0]?.emailIds ?? [];
  const byId = new Map((found.list ?? []).map((email) => [email.id, email]));
  const messages = ids.flatMap((id) => (byId.has(id) ? [message(byId.get(id)!)] : []));
  if (!messages.length) throw new HttpError(404, 'Not found');
  return { messages };
}
