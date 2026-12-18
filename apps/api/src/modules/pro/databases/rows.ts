import { db } from '@repo/db';
import { docDatabaseField, docDatabaseRow } from '@repo/db/schema/pro';
import { and, count, eq, max, sql } from 'drizzle-orm';
import { listAccessCandidates } from '#modules/members/service';
import { HttpError } from '#shared/lib';
import { requireDatabase } from './access';
import { lockDatabase } from './fields';
import { assertDatabaseSize, assertRowSize, cellBytes, storedBytes } from './size';
import { parseValue, type CellValue } from './values';

export const MAX_ROWS = 5_000;

const rowColumns = {
  id: docDatabaseRow.id,
  values: docDatabaseRow.values,
  position: docDatabaseRow.position,
};

// The cells to write and the ones to empty, each checked against its column.
async function checkedCells(projectId: number, databaseId: number, input: Record<string, unknown>) {
  const fields = await db
    .select()
    .from(docDatabaseField)
    .where(eq(docDatabaseField.databaseId, databaseId));
  const byId = new Map(fields.map((field) => [String(field.id), field]));
  const needsMembers = Object.keys(input).some((key) => byId.get(key)?.type === 'member');
  const members = new Set(
    needsMembers
      ? (await listAccessCandidates(projectId, 'documents'))
          .filter((candidate) => candidate.kind === 'member')
          .map((candidate) => candidate.userId)
      : [],
  );
  const set: Record<string, CellValue> = {};
  const emptied: string[] = [];
  for (const [key, raw] of Object.entries(input)) {
    const field = byId.get(key);
    if (!field) throw new HttpError(400, 'That column is not part of this database');
    const value = parseValue(field, raw, members);
    if (value === null) emptied.push(key);
    else set[key] = value;
  }
  return { set, emptied };
}

export async function addRow(
  projectId: number,
  databaseId: number,
  userId: string,
  input: Record<string, unknown>,
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const { set } = await checkedCells(projectId, record.id, input);
  assertRowSize(cellBytes(set));
  return db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    const [found] = await tx
      .select({ rows: count(), last: max(docDatabaseRow.position) })
      .from(docDatabaseRow)
      .where(eq(docDatabaseRow.databaseId, record.id));
    if (found!.rows >= MAX_ROWS) {
      throw new HttpError(400, `A database holds at most ${MAX_ROWS} rows`);
    }
    assertDatabaseSize((await storedBytes(tx, record.id)) + cellBytes(set));
    const [row] = await tx
      .insert(docDatabaseRow)
      .values({ databaseId: record.id, values: set, position: (found!.last ?? 0) + 1 })
      .returning(rowColumns);
    return row!;
  });
}

const inDatabase = (databaseId: number, rowId: number) =>
  and(eq(docDatabaseRow.id, rowId), eq(docDatabaseRow.databaseId, databaseId));

// The given cells are merged into the row in one statement, so two people writing different
// cells at once both keep theirs.
export async function updateRow(
  projectId: number,
  databaseId: number,
  rowId: number,
  userId: string,
  input: Record<string, unknown>,
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const { set, emptied } = await checkedCells(projectId, record.id, input);
  const removed = emptied.length
    ? sql`array[${sql.join(
        emptied.map((key) => sql`${key}`),
        sql`, `,
      )}]::text[]`
    : sql`'{}'::text[]`;
  // Throwing inside the transaction undoes the write, so the row is checked as merged.
  return db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    const [row] = await tx
      .update(docDatabaseRow)
      .set({
        values: sql`(${docDatabaseRow.values} || ${sql.param(set, docDatabaseRow.values)}) - ${removed}`,
        updatedAt: new Date(),
      })
      .where(inDatabase(record.id, rowId))
      .returning(rowColumns);
    if (!row) throw new HttpError(404, 'Row not found');
    // Emptying cells is always allowed, so a full database can be made smaller.
    if (Object.keys(set).length > 0) {
      assertRowSize(cellBytes(row.values));
      assertDatabaseSize(await storedBytes(tx, record.id));
    }
    return row;
  });
}

export async function deleteRow(
  projectId: number,
  databaseId: number,
  rowId: number,
  userId: string,
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const deleted = await db
    .delete(docDatabaseRow)
    .where(inDatabase(record.id, rowId))
    .returning({ id: docDatabaseRow.id });
  if (deleted.length === 0) throw new HttpError(404, 'Row not found');
}
