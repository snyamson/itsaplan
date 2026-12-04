import { db, projectDocument } from '@repo/db';
import { docDatabase } from '@repo/db/schema/pro';
import { and, eq, exists, isNull, or, sql, type SQL } from 'drizzle-orm';
import { documentVisibleTo } from '#modules/documents/access';
import { getProjectAccess } from '#shared/access';
import { HttpError } from '#shared/lib';

export type DatabaseRecord = typeof docDatabase.$inferSelect;

export async function isProjectOwner(projectId: number, userId: string): Promise<boolean> {
  return (await getProjectAccess(projectId, userId))?.role === 'owner';
}

// Who may open a database: whoever may open its home page; with no home page its owner;
// and with neither, a project owner, so it can still be given a home.
export function databaseVisibleTo(userId: string, projectOwner: boolean): SQL {
  const homeVisible = exists(
    db
      .select({ one: sql`1` })
      .from(projectDocument)
      .where(and(eq(projectDocument.id, docDatabase.homeDocumentId), documentVisibleTo(userId))),
  );
  const noHome = isNull(docDatabase.homeDocumentId);
  return or(
    homeVisible,
    and(noHome, eq(docDatabase.ownerUserId, userId)),
    projectOwner ? and(noHome, isNull(docDatabase.ownerUserId)) : undefined,
  )!;
}

// The one way a route reaches a database. Hidden, deleted and foreign ids all answer 404,
// so a caller cannot learn that a database exists.
export async function requireDatabase(
  projectId: number,
  databaseId: number,
  userId: string,
): Promise<DatabaseRecord> {
  const [row] = await db
    .select()
    .from(docDatabase)
    .where(
      and(
        eq(docDatabase.id, databaseId),
        eq(docDatabase.projectId, projectId),
        databaseVisibleTo(userId, await isProjectOwner(projectId, userId)),
      ),
    );
  if (!row) throw new HttpError(404, 'Database not found');
  return row;
}

// A page the caller may open, which a database can have as its home.
export async function requireHomePage(
  projectId: number,
  documentId: number,
  userId: string,
): Promise<void> {
  const [row] = await db
    .select({ id: projectDocument.id })
    .from(projectDocument)
    .where(
      and(
        eq(projectDocument.id, documentId),
        eq(projectDocument.projectId, projectId),
        isNull(projectDocument.archivedAt),
        documentVisibleTo(userId),
      ),
    );
  if (!row) throw new HttpError(404, 'Page not found');
}
