import { HttpError } from '#shared/lib';
import { engineJson } from './engine';
import { readFolders, requireMailbox } from './mailbox';

// A refusal for one message (not there, not an incoming one) leaves it out of "done"; an
// engine that cannot be reached stops the whole request.
async function each(userId: string, ids: string[], run: (path: string) => Promise<unknown>) {
  const mailbox = await requireMailbox(userId);
  const done: string[] = [];
  const failed: string[] = [];
  for (const id of new Set(ids)) {
    try {
      await run(`/api/messages/${encodeURIComponent(id)}/snooze`);
      done.push(id);
    } catch (error) {
      if (error instanceof HttpError && [400, 404, 409].includes(error.status)) failed.push(id);
      else throw error;
    }
  }
  return { done, failed, mailbox };
}

export async function snoozeMessages(userId: string, ids: string[], until: string) {
  const when = new Date(until);
  if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
    throw new HttpError(400, 'Choose a time in the future');
  }
  const mailbox = await requireMailbox(userId);
  const { done, failed } = await each(userId, ids, (path) =>
    engineJson(mailbox.config, mailbox.userId, path, {
      method: 'POST',
      json: { snoozedUntil: when.toISOString() },
    }),
  );
  return { done, failed };
}

export async function unsnoozeMessages(userId: string, ids: string[]) {
  const mailbox = await requireMailbox(userId);
  const { done, failed } = await each(userId, ids, (path) =>
    engineJson(mailbox.config, mailbox.userId, path, { method: 'DELETE' }),
  );
  return { done, failed };
}

export async function listSnoozed(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const { messages } = await engineJson<{
    messages: {
      id: string;
      threadId?: string | null;
      fromAddr?: string | null;
      subject?: string | null;
      snippet?: string | null;
      snoozedUntil?: string | number | null;
    }[];
  }>(
    mailbox.config,
    mailbox.userId,
    `/api/messages?snoozed=true&limit=100&mailboxId=${encodeURIComponent(mailboxId)}`,
  );
  return messages.map((message) => ({
    id: message.id,
    threadId: message.threadId ?? null,
    from: message.fromAddr ?? '',
    subject: message.subject ?? '',
    preview: message.snippet ?? '',
    until: message.snoozedUntil == null ? null : new Date(message.snoozedUntil).toISOString(),
  }));
}
