import { db, projectDocument } from '@repo/db';
import { docDatabase, docDatabaseField, docDatabaseRow } from '@repo/db/schema/pro';
import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import {
  databaseVisibleTo,
  isProjectOwner,
  requireDatabase,
  requireHomePage,
  type DatabaseRecord,
} from './access';

// Private when only some of the project may open it: its home page is private, or it has none.
const isPrivate = sql<boolean>`coalesce(${projectDocument.isPrivate}, true)`;

const summaryColumns = {
  id: docDatabase.id,
  name: docDatabase.name,
  homeDocumentId: docDatabase.homeDocumentId,
  isPrivate,
};

export async function listDatabases(projectId: number, userId: string) {
  return db
    .select(summaryColumns)
    .from(docDatabase)
    .leftJoin(projectDocument, eq(projectDocument.id, docDatabase.homeDocumentId))
    .where(
      and(
        eq(docDatabase.projectId, projectId),
        databaseVisibleTo(userId, await isProjectOwner(projectId, userId)),
      ),
    )
    .orderBy(asc(docDatabase.name), asc(docDatabase.id));
}

async function readDatabase(record: DatabaseRecord, canEdit: boolean) {
  const [summary] = await db
    .select(summaryColumns)
    .from(docDatabase)
    .leftJoin(projectDocument, eq(projectDocument.id, docDatabase.homeDocumentId))
    .where(eq(docDatabase.id, record.id));
  const { databaseId: _field, ...fieldColumns } = getTableColumns(docDatabaseField);
  const fields = await db
    .select(fieldColumns)
    .from(docDatabaseField)
    .where(eq(docDatabaseField.databaseId, record.id))
    .orderBy(asc(docDatabaseField.position), asc(docDatabaseField.id));
  const rows = await db
    .select({
      id: docDatabaseRow.id,
      values: docDatabaseRow.values,
      position: docDatabaseRow.position,
    })
    .from(docDatabaseRow)
    .where(eq(docDatabaseRow.databaseId, record.id))
    .orderBy(asc(docDatabaseRow.position), asc(docDatabaseRow.id));
  return { ...summary!, fields, rows, canEdit };
}

export async function getDatabase(
  projectId: number,
  databaseId: number,
  userId: string,
  canEdit: boolean,
) {
  return readDatabase(await requireDatabase(projectId, databaseId, userId), canEdit);
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new HttpError(400, 'A database needs a name');
  return trimmed;
}

export async function createDatabase(
  projectId: number,
  userId: string,
  input: { name: string; documentId: number },
) {
  const name = cleanName(input.name);
  await requireHomePage(projectId, input.documentId, userId);
  const record = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(docDatabase)
      .values({ projectId, name, homeDocumentId: input.documentId, ownerUserId: userId })
      .returning();
    await tx
      .insert(docDatabaseField)
      .values({ databaseId: created!.id, name: 'Name', type: 'text', position: 1 });
    return created!;
  });
  return readDatabase(record, true);
}

export async function updateDatabase(
  projectId: number,
  databaseId: number,
  userId: string,
  input: { name?: string; homeDocumentId?: number },
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const changes: Partial<DatabaseRecord> = { updatedAt: new Date() };
  if (input.name !== undefined) changes.name = cleanName(input.name);
  if (input.homeDocumentId !== undefined) {
    // Moving it changes who may open it.
    if (record.ownerUserId !== userId && !(await isProjectOwner(projectId, userId))) {
      throw new HttpError(403, 'Only its owner or a project owner can move a database');
    }
    await requireHomePage(projectId, input.homeDocumentId, userId);
    changes.homeDocumentId = input.homeDocumentId;
  }
  await db.update(docDatabase).set(changes).where(eq(docDatabase.id, record.id));
  return readDatabase(await requireDatabase(projectId, databaseId, userId), true);
}

export async function deleteDatabase(projectId: number, databaseId: number, userId: string) {
  const record = await requireDatabase(projectId, databaseId, userId);
  await db.delete(docDatabase).where(eq(docDatabase.id, record.id));
}
