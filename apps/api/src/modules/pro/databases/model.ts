import { t } from 'elysia';

const name = t.String({ minLength: 1, maxLength: 100 });

export const databaseParams = t.Object({ projectKey: t.String(), databaseId: t.Numeric() });

export const createDatabaseBody = t.Object({
  name,
  documentId: t.Integer(),
  // A simple table turned into a database: its header row and the text of its cells.
  fields: t.Optional(
    t.Array(t.Object({ name: t.String({ maxLength: 100 }) }), { minItems: 1, maxItems: 50 }),
  ),
  rows: t.Optional(
    t.Array(t.Array(t.String({ maxLength: 10_000 }), { maxItems: 50 }), { maxItems: 5_000 }),
  ),
});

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

const fieldType = t.UnionEnum([
  'text',
  'number',
  'select',
  'multi_select',
  'date',
  'checkbox',
  'url',
  'member',
]);
const options = t.Array(
  t.Object({ id: t.Optional(t.String()), name: t.String({ minLength: 1, maxLength: 100 }) }),
  { maxItems: 100 },
);
const values = t.Record(t.String(), t.Any());

export const fieldParams = t.Object({ ...databaseParams.properties, fieldId: t.Numeric() });
export const rowParams = t.Object({ ...databaseParams.properties, rowId: t.Numeric() });

export const createFieldBody = t.Object({ name, type: fieldType, options: t.Optional(options) });
export const updateFieldBody = t.Object({
  name: t.Optional(name),
  options: t.Optional(options),
  position: t.Optional(t.Integer({ minimum: 1 })),
});
export const createRowBody = t.Object({ values: t.Optional(values) });
export const updateRowBody = t.Object({ values });

export const DatabaseRowResponse = t.Object({
  id: t.Integer(),
  values,
  position: t.Integer(),
});

export const documentDatabasesParams = t.Object({
  projectKey: t.String(),
  documentId: t.Numeric(),
});
export const documentDatabaseParams = t.Object({
  ...documentDatabasesParams.properties,
  databaseId: t.Numeric(),
});
export const databaseShareBody = t.Object({ shared: t.Boolean() });
export const sharedDatabaseParams = t.Object({ token: t.String(), databaseId: t.Numeric() });
export const sharedDatabaseQuery = t.Object({ documentId: t.Numeric() });

export const DatabaseSharesResponse = t.Object({
  linked: t.Boolean(),
  databaseIds: t.Array(t.Integer()),
});
export const SharedDatabaseResponse = t.Object({
  name: t.String(),
  fields: DatabaseResponse.properties.fields,
  rows: DatabaseResponse.properties.rows,
});
export const DatabaseUsageResponse = t.Object({ pages: t.Integer() });
