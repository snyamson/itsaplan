import { db } from '@repo/db';
import { mailLink } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { HttpError, pgErrorCode } from '#shared/lib';
import { mailConfig, type MailConfig } from './config';
import { engineFetch, jmapCall, unavailable } from './engine';

interface Mailbox {
  id: string;
  name: string;
  role: string | null;
  unreadEmails: number;
  totalEmails: number;
}

function requireConfig(): MailConfig {
  const config = mailConfig();
  if (!config) throw new HttpError(404, 'Mail is not set up on this instance');
  return config;
}

async function findLink(userId: string) {
  const [link] = await db.select().from(mailLink).where(eq(mailLink.userId, userId));
  return link ?? null;
}

const lookupPath = (email: string) => `/api/bridge/user?email=${encodeURIComponent(email)}`;

export async function getMailStatus(userId: string) {
  const config = mailConfig();
  const link = await findLink(userId);
  const reachable = config
    ? await engineFetch(config, null, lookupPath(link?.engineEmail ?? '')).then(
        () => true,
        () => false,
      )
    : false;
  return {
    configured: !!config,
    linked: link ? { email: link.engineEmail } : null,
    reachable,
  };
}

export async function linkMailbox(userId: string, email: string) {
  const config = requireConfig();
  const response = await engineFetch(config, null, lookupPath(email));
  const found = (await response.json().catch(() => null)) as {
    id?: unknown;
    email?: unknown;
    error?: unknown;
  } | null;
  // A service without this address route also answers 404, with a page of its own.
  if (response.status === 404 && found?.error === 'Not found') {
    throw new HttpError(404, 'No mailbox has that address');
  }
  if (!response.ok || typeof found?.id !== 'string' || typeof found.email !== 'string') {
    throw unavailable();
  }
  const values = { userId, engineUserId: found.id, engineEmail: found.email };
  try {
    await db
      .insert(mailLink)
      .values(values)
      .onConflictDoUpdate({ target: mailLink.userId, set: values });
  } catch (error) {
    // The only other unique column is the engine user.
    if (pgErrorCode(error) === '23505') {
      throw new HttpError(409, 'Another member has this mailbox');
    }
    throw error;
  }
  return { email: found.email };
}

export async function unlinkMailbox(userId: string): Promise<void> {
  await db.delete(mailLink).where(eq(mailLink.userId, userId));
}

export async function listMailFolders(userId: string) {
  const config = requireConfig();
  const link = await findLink(userId);
  if (!link) throw new HttpError(404, 'Mail is not connected');
  const { list } = await jmapCall<{ list: Mailbox[] }>(config, link.engineUserId, 'Mailbox/get', {
    ids: null,
  });
  if (!Array.isArray(list)) throw unavailable();
  return list.map((box) => ({
    id: box.id,
    name: box.name,
    role: box.role,
    unread: box.unreadEmails,
    total: box.totalEmails,
  }));
}
