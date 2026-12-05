import { HttpError } from '#shared/lib';
import { engineJson } from './engine';
import { readFolders, requireMailbox, type Mailbox } from './mailbox';

type Field = 'sender' | 'subject' | 'body';
type Action = 'move' | 'forward' | 'spam' | 'trash' | 'reject';

export interface RuleInput {
  field: Field;
  operator: 'contains' | 'exact';
  value: string;
  action: Exclude<Action, 'reject'>;
  folder?: string;
  forwardTo?: string;
  keepCopy?: boolean;
  priority: number;
}

// The engine's names: its "email" is the sender and its "title" the subject.
const ENGINE_FIELD: Record<Field, string> = { sender: 'email', subject: 'title', body: 'content' };
const FIELD: Record<string, Field> = { email: 'sender', title: 'subject', content: 'body' };

interface EngineRule {
  id: string;
  matchField: string;
  matchOperator: 'contains' | 'exact';
  matchValue: string;
  action: 'store' | 'forward' | 'spam' | 'trash' | 'reject';
  folderId: string | null;
  forwardTo: string | null;
  keepCopy: boolean;
  priority: number;
}

const folderPrefix = (mailboxId: string) => `${mailboxId}~f~`;

async function readRules(mailbox: Mailbox, mailboxId: string): Promise<EngineRule[]> {
  const { rules } = await engineJson<{ rules: EngineRule[] }>(
    mailbox.config,
    mailbox.userId,
    `/api/routing-rules?mailboxId=${encodeURIComponent(mailboxId)}`,
  );
  return rules;
}

export async function listRules(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const rules = await readRules(mailbox, mailboxId);
  return rules
    .map((rule) => ({
      id: rule.id,
      field: FIELD[rule.matchField] ?? 'sender',
      operator: rule.matchOperator,
      value: rule.matchValue,
      action: rule.action === 'store' ? ('move' as const) : rule.action,
      folder: rule.folderId ? folderPrefix(mailboxId) + rule.folderId : null,
      forwardTo: rule.forwardTo,
      keepCopy: rule.keepCopy,
      priority: rule.priority,
    }))
    .sort((a, b) => a.priority - b.priority);
}

// Where a matching message goes, in the engine's words.
function destination(input: RuleInput, mailboxId: string): string {
  if (input.action === 'forward') {
    if (!input.forwardTo) throw new HttpError(400, 'Add the address to forward to');
    // Forwarding happens as mail arrives, before the body can be read.
    if (input.field === 'body') {
      throw new HttpError(400, 'A forwarding rule cannot look at the message body');
    }
    return 'forward';
  }
  if (input.action !== 'move') return input.action;
  if (!input.folder) throw new HttpError(400, 'Choose a folder');
  const prefix = folderPrefix(mailboxId);
  if (!input.folder.startsWith(prefix)) throw new HttpError(404, 'Folder not found');
  return `folder:${input.folder.slice(prefix.length)}`;
}

function ruleBody(input: RuleInput, mailboxId: string) {
  const to = destination(input, mailboxId);
  return {
    mailboxId,
    matchField: ENGINE_FIELD[input.field],
    matchOperator: input.operator,
    matchValue: input.value,
    destination: to,
    priority: input.priority,
    ...(to === 'forward' ? { forwardTo: input.forwardTo, keepCopy: !!input.keepCopy } : {}),
  };
}

export async function createRule(userId: string, input: RuleInput) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const { id } = await engineJson<{ id: string }>(
    mailbox.config,
    mailbox.userId,
    '/api/routing-rules',
    { method: 'POST', json: ruleBody(input, mailboxId) },
  );
  return { id };
}

// The engine lets whoever manages several mailboxes reach each one's rules by id, so a
// rule is first looked up among this mailbox's own.
async function ownRulePath(mailbox: Mailbox, mailboxId: string, ruleId: string) {
  const rules = await readRules(mailbox, mailboxId);
  if (!rules.some((rule) => rule.id === ruleId)) throw new HttpError(404, 'Rule not found');
  return `/api/routing-rules/${encodeURIComponent(ruleId)}`;
}

export async function updateRule(userId: string, ruleId: string, input: RuleInput) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const body = ruleBody(input, mailboxId);
  await engineJson(mailbox.config, mailbox.userId, await ownRulePath(mailbox, mailboxId, ruleId), {
    method: 'PATCH',
    json: body,
  });
  return { id: ruleId };
}

export async function deleteRule(userId: string, ruleId: string): Promise<void> {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  await engineJson(mailbox.config, mailbox.userId, await ownRulePath(mailbox, mailboxId, ruleId), {
    method: 'DELETE',
  });
}

export async function createFolder(userId: string, name: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const folder = await engineJson<{ id: string; name: string }>(
    mailbox.config,
    mailbox.userId,
    '/api/folders',
    { method: 'POST', json: { mailboxId, name } },
  );
  return { id: folderPrefix(mailboxId) + folder.id, name: folder.name };
}
