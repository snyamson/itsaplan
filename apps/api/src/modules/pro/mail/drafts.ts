import { HttpError } from '#shared/lib';
import { engineJson } from './engine';
import { readFolders, requireMailbox, type Mailbox } from './mailbox';

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export interface DraftInput {
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  html?: string;
  text?: string;
  inReplyTo?: string;
  references?: string[];
  threadId?: string;
  forwardOf?: string;
}

interface EngineFile {
  id: string;
  filename: string;
  type: string;
  size: number;
}

interface EngineDraft {
  id: string;
  toAddr: string | null;
  ccAddr: string | null;
  bccAddr: string | null;
  subject: string | null;
  textBody: string | null;
  htmlBody: string | null;
  inReplyTo: string | null;
  references: string | null;
  threadId: string | null;
  attachments?: EngineFile[];
}

export const draftPath = (draftId: string) => `/api/drafts/${encodeURIComponent(draftId)}`;

const files = (list: EngineFile[] | undefined) =>
  (list ?? []).map(({ id, filename, type, size }) => ({ id, name: filename, type, size }));

// Who the mail is from is the engine's answer about the mailbox, never part of a request.
export async function sender(mailbox: Mailbox) {
  const { address, mailboxId } = await readFolders(mailbox);
  return { from: address, mailboxId };
}

async function draftFields(mailbox: Mailbox, input: DraftInput) {
  const { forwardOf, references, ...fields } = input;
  return {
    ...fields,
    ...(references ? { references: references.join(' ') } : {}),
    ...(forwardOf ? { forwardOfMessageId: forwardOf } : {}),
    ...(await sender(mailbox)),
  };
}

export async function createDraft(userId: string, input: DraftInput) {
  const mailbox = await requireMailbox(userId);
  const { draft } = await engineJson<{ draft: { id: string; attachments?: EngineFile[] } }>(
    mailbox.config,
    mailbox.userId,
    '/api/drafts',
    { method: 'POST', json: await draftFields(mailbox, input) },
  );
  return { id: draft.id, attachments: files(draft.attachments) };
}

export async function readDraft(mailbox: Mailbox, draftId: string): Promise<EngineDraft> {
  const { draft } = await engineJson<{ draft: EngineDraft }>(
    mailbox.config,
    mailbox.userId,
    draftPath(draftId),
  );
  return draft;
}

export async function getDraft(userId: string, draftId: string) {
  const draft = await readDraft(await requireMailbox(userId), draftId);
  return {
    id: draft.id,
    to: draft.toAddr ?? '',
    cc: draft.ccAddr ?? '',
    bcc: draft.bccAddr ?? '',
    subject: draft.subject ?? '',
    html: draft.htmlBody ?? '',
    text: draft.textBody ?? '',
    inReplyTo: draft.inReplyTo,
    references: draft.references?.split(/\s+/).filter(Boolean) ?? [],
    threadId: draft.threadId,
    attachments: files(draft.attachments),
  };
}

export async function updateDraft(userId: string, draftId: string, input: DraftInput) {
  const mailbox = await requireMailbox(userId);
  await engineJson(mailbox.config, mailbox.userId, draftPath(draftId), {
    method: 'PATCH',
    json: await draftFields(mailbox, input),
  });
  return { id: draftId };
}

export async function deleteDraft(userId: string, draftId: string): Promise<void> {
  const mailbox = await requireMailbox(userId);
  await engineJson(mailbox.config, mailbox.userId, draftPath(draftId), { method: 'DELETE' });
}

export async function addDraftFile(userId: string, draftId: string, file: File) {
  if (file.size > MAX_FILE_BYTES) throw new HttpError(413, 'The file is larger than 25 MB');
  const mailbox = await requireMailbox(userId);
  const form = new FormData();
  form.append('attachments', file, file.name);
  const { attachments } = await engineJson<{ attachments: EngineFile[] }>(
    mailbox.config,
    mailbox.userId,
    `${draftPath(draftId)}/attachments`,
    { method: 'POST', body: form },
  );
  return files(attachments);
}

export async function removeDraftFile(
  userId: string,
  draftId: string,
  attachmentId: string,
): Promise<void> {
  const mailbox = await requireMailbox(userId);
  await engineJson(
    mailbox.config,
    mailbox.userId,
    `${draftPath(draftId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' },
  );
}
