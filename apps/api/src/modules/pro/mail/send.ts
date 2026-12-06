import { db } from '@repo/db';
import { sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import { draftPath, readDraft, sender } from './drafts';
import { engineJson, type EngineOptions } from './engine';
import { readFolders, requireMailbox, type Mailbox } from './mailbox';

const SEND_TIMEOUT_MS = 60_000;
// A time this far back is a mistake; less is the distance between two clocks.
const PAST_TOLERANCE_MS = 60_000;

// Without a reply nobody knows whether the provider took the mail, so a second try could
// send it twice.
const sendOptions = (): EngineOptions => ({
  timeoutMs: Number(process.env.MAIL_ENGINE_SEND_TIMEOUT_MS) || SEND_TIMEOUT_MS,
  noReply: () =>
    new HttpError(
      504,
      'The mail may have been sent. Check Sent and Scheduled before sending it again.',
    ),
});

function scheduleTime(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time < Date.now() - PAST_TOLERANCE_MS) {
    throw new HttpError(400, 'Choose a time in the future');
  }
  return new Date(time).toISOString();
}

// One send of a draft at a time, so two presses of Send cannot both reach the engine.
async function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    const [row] = (await tx.execute(
      sql`SELECT pg_try_advisory_xact_lock(hashtext(${key})) AS locked`,
    )) as unknown as { locked: boolean }[];
    if (!row?.locked) throw new HttpError(409, 'This message is already being sent');
    return run();
  });
}

async function deliver(
  mailbox: Mailbox,
  draftId: string,
  scheduledAt: string | undefined,
  followUpDays: number | undefined,
) {
  const draft = await readDraft(mailbox, draftId);
  if (!draft.toAddr?.trim()) throw new HttpError(400, 'Add a recipient');
  if (!draft.subject?.trim()) throw new HttpError(400, 'Add a subject');
  const optional = {
    cc: draft.ccAddr,
    bcc: draft.bccAddr,
    html: draft.htmlBody,
    text: draft.textBody,
    inReplyTo: draft.inReplyTo,
    references: draft.references,
    threadId: draft.threadId,
    scheduledAt,
    followUpDays,
  };
  const result = await engineJson<{
    messageId: string;
    scheduled?: boolean;
    undoSeconds?: number;
    undoRemainingMs?: number;
  }>(
    mailbox.config,
    mailbox.userId,
    '/api/send',
    {
      method: 'POST',
      json: {
        ...(await sender(mailbox)),
        draftId,
        // A send that is not scheduled waits out the person's undo window first.
        ...(scheduledAt ? {} : { undoSend: true }),
        to: draft.toAddr,
        subject: draft.subject,
        ...Object.fromEntries(Object.entries(optional).filter(([, value]) => value)),
      },
    },
    sendOptions(),
  );
  // The engine leaves the draft in place. The mail has gone, so a failure here only
  // leaves a copy behind in Drafts.
  await engineJson(mailbox.config, mailbox.userId, draftPath(draftId), { method: 'DELETE' }).catch(
    (error: unknown) => console.error('[mail] a sent draft was not removed:', error),
  );
  const undoMs = result.undoSeconds ? (result.undoRemainingMs ?? result.undoSeconds * 1000) : 0;
  return {
    id: result.messageId,
    scheduled: !!result.scheduled,
    ...(undoMs > 0 ? { undoMs } : {}),
  };
}

export async function sendDraft(
  userId: string,
  input: { draftId: string; scheduledAt?: string; followUpDays?: number },
) {
  const scheduledAt = scheduleTime(input.scheduledAt);
  const mailbox = await requireMailbox(userId);
  return once(`mail-send:${mailbox.userId}:${input.draftId}`, () =>
    deliver(mailbox, input.draftId, scheduledAt, input.followUpDays),
  );
}

export async function listScheduled(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const { messages } = await engineJson<{
    messages: {
      id: string;
      toAddr: string | null;
      subject: string | null;
      scheduledAt?: string;
    }[];
  }>(
    mailbox.config,
    mailbox.userId,
    `/api/messages?scheduled=true&limit=100&mailboxId=${encodeURIComponent(mailboxId)}`,
  );
  return messages.map((message) => ({
    id: message.id,
    to: message.toAddr ?? '',
    subject: message.subject ?? '',
    scheduledAt: message.scheduledAt ?? null,
  }));
}

export async function actOnScheduled(
  userId: string,
  messageId: string,
  action: 'cancel-schedule' | 'send-now',
): Promise<void> {
  const mailbox = await requireMailbox(userId);
  await engineJson(
    mailbox.config,
    mailbox.userId,
    `/api/messages/${encodeURIComponent(messageId)}/${action}`,
    { method: 'POST' },
    action === 'send-now' ? sendOptions() : {},
  );
}
