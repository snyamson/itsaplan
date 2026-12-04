import { db } from '@repo/db';
import { docDatabaseField, docDatabaseView } from '@repo/db/schema/pro';
import { and, asc, count, eq, max } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import { requireDatabase } from './access';
import { lockDatabase } from './fields';

export const MAX_VIEWS = 30;

export type ViewConfig = {
  filters?: { fieldId: number; op: string; value?: string }[];
  sorts?: { fieldId: number; direction: string }[];
  groupFieldId?: number;
  dateFieldId?: number;
  valueFieldId?: number;
  chart?: string;
};

export const viewColumns = {
  id: docDatabaseView.id,
  name: docDatabaseView.name,
  type: docDatabaseView.type,
  config: docDatabaseView.config,
  position: docDatabaseView.position,
};

export const listViews = (databaseId: number) =>
  db
    .select(viewColumns)
    .from(docDatabaseView)
    .where(eq(docDatabaseView.databaseId, databaseId))
    .orderBy(asc(docDatabaseView.position), asc(docDatabaseView.id));

const referenced = (config: ViewConfig) =>
  [
    ...(config.filters ?? []).map((filter) => filter.fieldId),
    ...(config.sorts ?? []).map((sort) => sort.fieldId),
    config.groupFieldId,
    config.dateFieldId,
    config.valueFieldId,
  ].filter((id): id is number => id !== undefined);

async function assertOwnFields(databaseId: number, config: ViewConfig) {
  const rows = await db
    .select({ id: docDatabaseField.id })
    .from(docDatabaseField)
    .where(eq(docDatabaseField.databaseId, databaseId));
  const own = new Set(rows.map((row) => row.id));
  if (referenced(config).some((id) => !own.has(id))) {
    throw new HttpError(400, 'A view can only use columns of its database');
  }
}

// A deleted column leaves the views that used it.
export function withoutField(config: ViewConfig, fieldId: number): ViewConfig {
  const next: ViewConfig = { ...config };
  if (next.filters) next.filters = next.filters.filter((filter) => filter.fieldId !== fieldId);
  if (next.sorts) next.sorts = next.sorts.filter((sort) => sort.fieldId !== fieldId);
  for (const key of ['groupFieldId', 'dateFieldId', 'valueFieldId'] as const) {
    if (next[key] === fieldId) delete next[key];
  }
  return next;
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new HttpError(400, 'A view needs a name');
  return trimmed;
}

export async function addView(
  projectId: number,
  databaseId: number,
  userId: string,
  input: { name: string; type: string; config?: ViewConfig },
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const name = cleanName(input.name);
  await assertOwnFields(record.id, input.config ?? {});
  return db.transaction(async (tx) => {
    await lockDatabase(tx, record.id);
    const [found] = await tx
      .select({ views: count(), last: max(docDatabaseView.position) })
      .from(docDatabaseView)
      .where(eq(docDatabaseView.databaseId, record.id));
    if (found!.views >= MAX_VIEWS) {
      throw new HttpError(400, `A database holds at most ${MAX_VIEWS} views`);
    }
    const [view] = await tx
      .insert(docDatabaseView)
      .values({
        databaseId: record.id,
        name,
        type: input.type,
        config: input.config ?? {},
        position: (found!.last ?? 0) + 1,
      })
      .returning(viewColumns);
    return view!;
  });
}

const inDatabase = (databaseId: number, viewId: number) =>
  and(eq(docDatabaseView.id, viewId), eq(docDatabaseView.databaseId, databaseId));

export async function updateView(
  projectId: number,
  databaseId: number,
  viewId: number,
  userId: string,
  input: { name?: string; config?: ViewConfig },
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const changes: Partial<typeof docDatabaseView.$inferInsert> = {};
  if (input.name !== undefined) changes.name = cleanName(input.name);
  if (input.config !== undefined) {
    await assertOwnFields(record.id, input.config);
    changes.config = input.config;
  }
  const [view] = Object.keys(changes).length
    ? await db
        .update(docDatabaseView)
        .set(changes)
        .where(inDatabase(record.id, viewId))
        .returning(viewColumns)
    : await db.select(viewColumns).from(docDatabaseView).where(inDatabase(record.id, viewId));
  if (!view) throw new HttpError(404, 'View not found');
  return view;
}

export async function deleteView(
  projectId: number,
  databaseId: number,
  viewId: number,
  userId: string,
) {
  const record = await requireDatabase(projectId, databaseId, userId);
  const deleted = await db
    .delete(docDatabaseView)
    .where(inDatabase(record.id, viewId))
    .returning({ id: docDatabaseView.id });
  if (deleted.length === 0) throw new HttpError(404, 'View not found');
}
