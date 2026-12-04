import { db } from '@repo/db';
import {
  docDatabase,
  docDatabaseField,
  docDatabaseRow,
  docDatabaseView,
} from '@repo/db/schema/pro';
import { and, asc, count, eq, max, sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import { requireDatabase } from './access';
import type { Option } from './values';
import { withoutField } from './views';

export const MAX_FIELDS = 50;
const MAX_OPTIONS = 100;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Holds the database's row until the transaction ends, so two writers cannot both pass a limit.
export const lockDatabase = (tx: Tx, databaseId: number) =>
  tx
    .select({ id: docDatabase.id })
    .from(docDatabase)
    .where(eq(docDatabase.id, databaseId))
    .for('update');

const hasOptions = (type: string) => type === 'select' || type === 'multi_select';

// An option keeps its id when one is given and known; any other gets a new one.
function cleanOptions(input: { id?: string; name: string }[], known: Option[]): Option[] {
  if (input.length > MAX_OPTIONS) {
    throw new HttpError(400, `A column holds at most ${MAX_OPTIONS} options`);
  }
  const ids = new Set(known.map((option) => option.id));
  return input.map((option) => {
    const name = option.name.trim();
    if (!name) throw new HttpError(400, 'An option needs a name');
    const id = option.id && ids.delete(option.id) ? option.id : crypto.randomUUID();
    return { id, name };
  });
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new HttpError(400, 'A column needs a name');
  return trimmed;
}

async function requireField(databaseId: number, fieldId: number) {
  const [field] = await db
    .select()
    .from(docDatabaseField)
    .where(and(eq(docDatabaseField.id, fieldId), eq(docDatabaseField.databaseId, databaseId)));
  if (!field) throw new HttpError(404, 'Column not found');
  return field;
}

export async function addField(
  projectId: number,
  databaseId: number,
  userId: string,
  input: { name: string; type: string; options?: { id?: string; name: string }[] },
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const name = cleanName(input.name);
  const options = hasOptions(input.type) ? cleanOptions(input.options ?? [], []) : [];
  await db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    const [found] = await tx
      .select({ fields: count(), last: max(docDatabaseField.position) })
      .from(docDatabaseField)
      .where(eq(docDatabaseField.databaseId, record.id));
    if (found!.fields >= MAX_FIELDS) {
      throw new HttpError(400, `A database holds at most ${MAX_FIELDS} columns`);
    }
    await tx.insert(docDatabaseField).values({
      databaseId: record.id,
      name,
      type: input.type,
      options,
      position: (found!.last ?? 0) + 1,
    });
  });
}

// Takes option ids out of a column's cells, emptying a cell left with none.
async function dropOptions(tx: Tx, databaseId: number, fieldId: number, removed: string[]) {
  const key = String(fieldId);
  for (const id of removed) {
    await tx.execute(sql`
      UPDATE doc_database_row SET values = CASE
        WHEN values -> ${key} = to_jsonb(${id}::text) THEN values - ${key}
        WHEN jsonb_typeof(values -> ${key}) = 'array' AND (values -> ${key}) - ${id}::text = '[]'::jsonb
          THEN values - ${key}
        WHEN jsonb_typeof(values -> ${key}) = 'array'
          THEN jsonb_set(values, array[${key}::text], (values -> ${key}) - ${id}::text)
        ELSE values
      END
      WHERE database_id = ${databaseId} AND values ? ${key}`);
  }
}

export async function updateField(
  projectId: number,
  databaseId: number,
  fieldId: number,
  userId: string,
  input: { name?: string; options?: { id?: string; name: string }[]; position?: number },
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const field = await requireField(record.id, fieldId);
  const changes: Partial<typeof docDatabaseField.$inferInsert> = {};
  if (input.name !== undefined) changes.name = cleanName(input.name);
  if (input.options !== undefined) {
    if (!hasOptions(field.type)) throw new HttpError(400, 'This column has no options');
    changes.options = cleanOptions(input.options, field.options);
  }
  await db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    if (changes.options) {
      const kept = new Set(changes.options.map((option) => option.id));
      const removed = field.options.filter((option) => !kept.has(option.id)).map((o) => o.id);
      await dropOptions(tx, record.id, field.id, removed);
    }
    if (input.position !== undefined) {
      const rows = await tx
        .select({ id: docDatabaseField.id })
        .from(docDatabaseField)
        .where(eq(docDatabaseField.databaseId, record.id))
        .orderBy(asc(docDatabaseField.position), asc(docDatabaseField.id));
      const order = rows.map((row) => row.id).filter((id) => id !== field.id);
      order.splice(Math.max(0, input.position - 1), 0, field.id);
      for (const [index, id] of order.entries()) {
        await tx
          .update(docDatabaseField)
          .set({ position: index + 1 })
          .where(eq(docDatabaseField.id, id));
      }
    }
    if (Object.keys(changes).length > 0) {
      await tx.update(docDatabaseField).set(changes).where(eq(docDatabaseField.id, field.id));
    }
  });
}

export async function deleteField(
  projectId: number,
  databaseId: number,
  fieldId: number,
  userId: string,
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const field = await requireField(record.id, fieldId);
  await db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    const [found] = await tx
      .select({ fields: count() })
      .from(docDatabaseField)
      .where(eq(docDatabaseField.databaseId, record.id));
    if (found!.fields <= 1) throw new HttpError(400, 'A database keeps at least one column');
    await tx.delete(docDatabaseField).where(eq(docDatabaseField.id, field.id));
    const views = await tx
      .select({ id: docDatabaseView.id, config: docDatabaseView.config })
      .from(docDatabaseView)
      .where(eq(docDatabaseView.databaseId, record.id));
    for (const view of views) {
      await tx
        .update(docDatabaseView)
        .set({ config: withoutField(view.config, field.id) })
        .where(eq(docDatabaseView.id, view.id));
    }
    await tx
      .update(docDatabaseRow)
      .set({ values: sql`${docDatabaseRow.values} - ${String(field.id)}` })
      .where(eq(docDatabaseRow.databaseId, record.id));
  });
}
