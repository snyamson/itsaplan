import { db } from '@repo/db';
import { mailLink } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import { mailConfig, type MailConfig } from './config';
import { jmapCall, unavailable } from './engine';

export interface Mailbox {
  config: MailConfig;
  // The engine user the member's mail belongs to. Never taken from a request.
  userId: string;
}

export function requireConfig(): MailConfig {
  const config = mailConfig();
  if (!config) throw new HttpError(404, 'Mail is not set up on this instance');
  return config;
}

export async function findLink(userId: string) {
  const [link] = await db.select().from(mailLink).where(eq(mailLink.userId, userId));
  return link ?? null;
}

export async function requireMailbox(userId: string): Promise<Mailbox> {
  const config = requireConfig();
  const link = await findLink(userId);
  if (!link) throw new HttpError(404, 'Mail is not connected');
  return { config, userId: link.engineUserId };
}

interface EngineFolder {
  id: string;
  name: string;
  parentId: string | null;
  role: string | null;
  unreadEmails: number;
  totalEmails: number;
}

// The engine lists one entry per address, which counts all its mail, then that address's
// folders under it. Until members have several addresses, the first one is theirs.
export async function readFolders({ config, userId }: Mailbox) {
  const { list } = await jmapCall<{ list: EngineFolder[] }>(config, userId, 'Mailbox/get', {
    ids: null,
  });
  if (!Array.isArray(list)) throw unavailable();
  const root = list.find((box) => !box.parentId);
  if (!root) throw unavailable();
  const [, name, address] = /^(.*?)\s*<([^>]+)>$/.exec(root.name) ?? [null, root.name, root.name];
  return {
    // The engine's id of the address, which its web routes call the mailbox.
    mailboxId: root.id,
    address: address!,
    name: name!,
    folders: list
      .filter((box) => box.parentId === root.id)
      .map((box) => ({
        id: box.id,
        name: box.name,
        role: box.role,
        unread: box.unreadEmails,
        total: box.totalEmails,
      })),
  };
}
