import { t } from 'elysia';

const name = t.String({ minLength: 1, maxLength: 100 });

export const databaseParams = t.Object({ projectKey: t.String(), databaseId: t.Numeric() });

export const createDatabaseBody = t.Object({ name, documentId: t.Integer() });

export const updateDatabaseBody = t.Object({
  name: t.Optional(name),
  homeDocumentId: t.Optional(t.Integer()),
});

const summary = {
  id: t.Integer(),
  name: t.String(),
  homeDocumentId: t.Union([t.Integer(), t.Null()]),
  isPrivate: t.Boolean(),
};

export const DatabaseSummaryListResponse = t.Array(t.Object(summary));

export const DatabaseResponse = t.Object({
  ...summary,
  fields: t.Array(
    t.Object({
      id: t.Integer(),
      name: t.String(),
      type: t.String(),
      options: t.Array(t.Object({ id: t.String(), name: t.String() })),
      position: t.Integer(),
    }),
  ),
  rows: t.Array(
    t.Object({ id: t.Integer(), values: t.Record(t.String(), t.Any()), position: t.Integer() }),
  ),
  canEdit: t.Boolean(),
});
