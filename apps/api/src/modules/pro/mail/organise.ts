import { HttpError } from '#shared/lib';
import { jmapCall } from './engine';
import { readFolders, requireMailbox, type Mailbox } from './mailbox';

export type MailAction =
  | 'read'
  | 'unread'
  | 'star'
  | 'unstar'
  | 'archive'
  | 'trash'
  | 'junk'
  | 'inbox'
  | 'move'
  | 'delete';

const KEYWORDS: Partial<Record<MailAction, Record<string, true | null>>> = {
  read: { 'keywords/$seen': true },
  unread: { 'keywords/$seen': null },
  star: { 'keywords/$flagged': true },
  unstar: { 'keywords/$flagged': null },
};

interface SetResult {
  updated?: Record<string, unknown> | null;
  destroyed?: string[] | null;
}

async function roleFolder(mailbox: Mailbox, role: string): Promise<string> {
  const { folders } = await readFolders(mailbox);
  const found = folders.find((folder) => folder.role === role);
  if (!found) throw new HttpError(404, 'Folder not found');
  return found.id;
}

// The engine deletes for good only from Trash and otherwise moves there, so the same is
// asked of the caller: nothing is removed for good in one step.
async function assertInTrash(mailbox: Mailbox, ids: string[]): Promise<void> {
  const trash = await roleFolder(mailbox, 'trash');
  const { list } = await jmapCall<{ list: { mailboxIds: Record<string, boolean> }[] }>(
    mailbox.config,
    mailbox.userId,
    'Email/get',
    { ids, properties: ['id', 'mailboxIds'] },
  );
  if (list.some((email) => !email.mailboxIds[trash])) {
    throw new HttpError(409, 'Only messages in Trash can be deleted for good');
  }
}

async function patchFor(mailbox: Mailbox, action: MailAction, folder: string | undefined) {
  const keywords = KEYWORDS[action];
  if (keywords) return keywords;
  if (action === 'move' && !folder) throw new HttpError(400, 'Choose a folder');
  const target = action === 'move' ? folder! : await roleFolder(mailbox, action);
  return { mailboxIds: { [target]: true } };
}

export async function organiseMessages(
  userId: string,
  input: { ids: string[]; action: MailAction; folder?: string },
) {
  const mailbox = await requireMailbox(userId);
  const ids = [...new Set(input.ids)];
  let args: Record<string, unknown>;
  if (input.action === 'delete') {
    await assertInTrash(mailbox, ids);
    args = { destroy: ids };
  } else {
    const patch = await patchFor(mailbox, input.action, input.folder);
    args = { update: Object.fromEntries(ids.map((id) => [id, patch])) };
  }
  const result = await jmapCall<SetResult>(mailbox.config, mailbox.userId, 'Email/set', args);
  const changed = new Set([...Object.keys(result.updated ?? {}), ...(result.destroyed ?? [])]);
  return {
    done: ids.filter((id) => changed.has(id)),
    failed: ids.filter((id) => !changed.has(id)),
  };
}
