import { db } from '@repo/db';
import { mailLink } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { HttpError, pgErrorCode } from '#shared/lib';
import { mailConfig } from './config';
import { engineFetch, unavailable } from './engine';
import { findLink, readFolders, requireConfig, requireMailbox } from './mailbox';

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
  const { address, name, folders } = await readFolders(await requireMailbox(userId));
  return { address, name, folders };
}
