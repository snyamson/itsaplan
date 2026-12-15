import { db, documentLinkAccess } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { getSharingSettings } from '#modules/settings/service';

export type LinkLevel = 'view' | 'comment' | 'edit';

const RANK: Record<LinkLevel, number> = { view: 0, comment: 1, edit: 2 };

export const allows = (level: LinkLevel, need: LinkLevel) => RANK[level] >= RANK[need];

// What the people who hold the page's link may do. The stored level belongs to one token,
// so a link made again reads only. While the instance does not allow guests every link
// reads only, and the stored level stays for when it does.
export async function linkLevel(documentId: number, token: string): Promise<LinkLevel> {
  if (!(await getSharingSettings()).guests) return 'view';
  const [row] = await db
    .select({ access: documentLinkAccess.access })
    .from(documentLinkAccess)
    .where(and(eq(documentLinkAccess.documentId, documentId), eq(documentLinkAccess.token, token)));
  return row?.access ?? 'view';
}
