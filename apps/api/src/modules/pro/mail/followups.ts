import { HttpError } from '#shared/lib';
import { engineJson } from './engine';
import { readFolders, requireMailbox } from './mailbox';

export async function listFollowUps(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const { followUps } = await engineJson<{
    followUps: {
      id: string;
      messageId: string;
      subject: string | null;
      toAddr: string;
      sentAt: string;
      dueAt: string;
    }[];
  }>(mailbox.config, mailbox.userId, `/api/follow-ups?mailboxId=${encodeURIComponent(mailboxId)}`);
  return followUps.map((item) => ({
    id: item.id,
    messageId: item.messageId,
    subject: item.subject ?? '',
    to: item.toAddr,
    sentAt: item.sentAt,
    dueAt: item.dueAt,
  }));
}

export async function updateFollowUp(
  userId: string,
  followUpId: string,
  input: { action: 'dismiss' | 'snooze'; days?: number },
) {
  if (input.action === 'snooze' && !input.days) throw new HttpError(400, 'Choose a delay');
  const mailbox = await requireMailbox(userId);
  await engineJson(
    mailbox.config,
    mailbox.userId,
    `/api/follow-ups/${encodeURIComponent(followUpId)}`,
    {
      method: 'PATCH',
      json:
        input.action === 'snooze' ? { action: 'snooze', days: input.days } : { action: 'dismiss' },
    },
  );
  return { ok: true };
}
