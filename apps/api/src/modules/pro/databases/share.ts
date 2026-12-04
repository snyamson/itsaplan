import { db, projectDocument, user } from '@repo/db';
import {
  docDatabase,
  docDatabaseField,
  docDatabaseRow,
  docDatabaseShare,
} from '@repo/db/schema/pro';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { assertSharingEnabled } from '#modules/share/index';
import { getSharedDocument } from '#modules/share/service';
import { HttpError } from '#shared/lib';
import { requireDatabase, requireHomePage } from './access';
import { documentShowsDatabase } from './usage';
import { listViews, type ViewConfig } from './views';

// The token of the public link that reaches a page: its own, or an ancestor's that takes its
// subpages. Null when no live link reaches it.
async function linkToken(documentId: number): Promise<string | null> {
  let id: number | null = documentId;
  const seen = new Set<number>();
  while (id !== null && !seen.has(id)) {
    seen.add(id);
    const [row] = await db
      .select({ token: projectDocument.shareToken, parentId: projectDocument.parentId })
      .from(projectDocument)
      .where(eq(projectDocument.id, id));
    if (!row) return null;
    if (row.token && (await getSharedDocument(row.token, documentId))) return row.token;
    id = row.parentId;
  }
  return null;
}

export async function listDatabaseShares(projectId: number, documentId: number, userId: string) {
  await requireHomePage(projectId, documentId, userId);
  const token = await linkToken(documentId);
  if (!token) return { linked: false, databaseIds: [] };
  const rows = await db
    .select({ databaseId: docDatabaseShare.databaseId })
    .from(docDatabaseShare)
    .where(and(eq(docDatabaseShare.documentId, documentId), eq(docDatabaseShare.token, token)));
  return { linked: true, databaseIds: rows.map((row) => row.databaseId) };
}

// A database is private when its home page is, or when it has none. A private one is never
// on a public link, whatever was switched on before it became private.
async function isPublishable(databaseId: number): Promise<boolean> {
  const [row] = await db
    .select({ isPrivate: projectDocument.isPrivate })
    .from(docDatabase)
    .innerJoin(projectDocument, eq(projectDocument.id, docDatabase.homeDocumentId))
    .where(eq(docDatabase.id, databaseId));
  return row !== undefined && !row.isPrivate;
}

export async function setDatabaseShare(
  projectId: number,
  documentId: number,
  databaseId: number,
  userId: string,
  shared: boolean,
) {
  await requireHomePage(projectId, documentId, userId);
  await requireDatabase(projectId, databaseId, userId);
  const where = and(
    eq(docDatabaseShare.documentId, documentId),
    eq(docDatabaseShare.databaseId, databaseId),
  );
  if (!shared) {
    await db.delete(docDatabaseShare).where(where);
    return;
  }
  await assertSharingEnabled(projectId);
  if (!(await isPublishable(databaseId))) {
    throw new HttpError(409, 'A private database cannot be shared publicly');
  }
  const token = await linkToken(documentId);
  if (!token) throw new HttpError(409, 'Share the page publicly first');
  if (!(await documentShowsDatabase(documentId, databaseId))) {
    throw new HttpError(409, 'This page does not show that database');
  }
  await db
    .insert(docDatabaseShare)
    .values({ documentId, databaseId, token, createdByUserId: userId })
    .onConflictDoUpdate({
      target: [docDatabaseShare.documentId, docDatabaseShare.databaseId],
      set: { token, createdByUserId: userId },
    });
}

// What a visitor of a public page sees of a database it shows: its name, and its rows only
// while it is switched on for the link they came by. Members appear as names.
export async function getSharedDatabase(token: string, documentId: number, databaseId: number) {
  const bundle = await getSharedDocument(token, documentId);
  if (!bundle || !(await documentShowsDatabase(documentId, databaseId))) return null;
  if (!(await isPublishable(databaseId))) return null;
  const [record] = await db
    .select({ name: docDatabase.name })
    .from(docDatabase)
    .innerJoin(projectDocument, eq(projectDocument.projectId, docDatabase.projectId))
    .where(and(eq(docDatabase.id, databaseId), eq(projectDocument.id, documentId)));
  if (!record) return null;
  const [share] = await db
    .select({ token: docDatabaseShare.token })
    .from(docDatabaseShare)
    .where(
      and(eq(docDatabaseShare.documentId, documentId), eq(docDatabaseShare.databaseId, databaseId)),
    );
  if (share?.token !== token) return { name: record.name, fields: [], rows: [], views: [] };
  const fields = await db
    .select({
      id: docDatabaseField.id,
      name: docDatabaseField.name,
      type: docDatabaseField.type,
      options: docDatabaseField.options,
      position: docDatabaseField.position,
    })
    .from(docDatabaseField)
    .where(eq(docDatabaseField.databaseId, databaseId))
    .orderBy(asc(docDatabaseField.position), asc(docDatabaseField.id));
  const rows = await db
    .select({
      id: docDatabaseRow.id,
      values: docDatabaseRow.values,
      position: docDatabaseRow.position,
    })
    .from(docDatabaseRow)
    .where(eq(docDatabaseRow.databaseId, databaseId))
    .orderBy(asc(docDatabaseRow.position), asc(docDatabaseRow.id));
  const views = await listViews(databaseId);
  await nameMembers(fields, rows, views);
  return { name: record.name, fields, rows, views };
}

async function nameMembers(
  fields: { id: number; type: string }[],
  rows: { values: Record<string, unknown> }[],
  views: { config: Record<string, unknown> }[],
) {
  const keys = fields.filter((field) => field.type === 'member').map((field) => String(field.id));
  const filtered = views.flatMap((view) =>
    ((view.config as ViewConfig).filters ?? [])
      .filter((filter) => keys.includes(String(filter.fieldId)))
      .map((filter) => filter.value),
  );
  const held = rows.flatMap((row) => keys.map((key) => row.values[key]));
  const ids = [...new Set([...held, ...filtered])].filter(
    (id): id is string => typeof id === 'string' && id !== '',
  );
  if (ids.length === 0) return;
  const people = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, ids));
  const names = new Map(people.map((person) => [person.id, person.name]));
  // A filter on a member column must match the names the rows now carry, and carry no id.
  for (const view of views) {
    const filters = (view.config as ViewConfig).filters;
    if (!filters) continue;
    view.config = {
      ...view.config,
      filters: filters.map((filter) =>
        keys.includes(String(filter.fieldId)) && filter.value
          ? { ...filter, value: names.get(filter.value) ?? '' }
          : filter,
      ),
    };
  }
  for (const row of rows) {
    for (const key of keys) {
      if (row.values[key] !== undefined) {
        row.values = { ...row.values, [key]: names.get(row.values[key] as string) ?? '' };
      }
    }
  }
}
