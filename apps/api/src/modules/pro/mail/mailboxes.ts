import { engineJson } from './engine';
import { readFolders, requireMailbox } from './mailbox';

interface EngineMailbox {
  id: string;
  displayName: string | null;
  senderAddresses?: string[];
}

export async function listMailboxes(userId: string) {
  const mailbox = await requireMailbox(userId);
  const { mailboxId } = await readFolders(mailbox);
  const { mailboxes } = await engineJson<{ mailboxes: EngineMailbox[] }>(
    mailbox.config,
    mailbox.userId,
    '/api/mailboxes',
  );
  return mailboxes.map((entry) => ({
    id: entry.id,
    address: entry.senderAddresses?.[0] ?? '',
    displayName: entry.displayName ?? null,
    current: entry.id === mailboxId,
  }));
}

// A new address of your own on one of your domains. The engine sets up its routing, and
// refuses an address that is already in use.
export async function createMailbox(
  userId: string,
  input: { localPart: string; domainId: string; displayName?: string },
) {
  const mailbox = await requireMailbox(userId);
  const created = await engineJson<{ id: string; address: string }>(
    mailbox.config,
    mailbox.userId,
    '/api/mailboxes',
    {
      method: 'POST',
      json: {
        localPart: input.localPart.toLowerCase(),
        domainId: input.domainId,
        ...(input.displayName?.trim() ? { displayName: input.displayName.trim() } : {}),
        type: 'personal',
      },
    },
    { timeoutMs: 60_000 },
  );
  return { id: created.id, address: created.address };
}
