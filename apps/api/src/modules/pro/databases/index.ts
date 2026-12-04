import { Elysia } from 'elysia';
import { assertPermission, requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { HttpError } from '#shared/lib';
import { accessErrors, commonErrors, errors } from '#shared/responses';
import { requireDatabase } from './access';
import { getSharedDatabase, listDatabaseShares, setDatabaseShare } from './share';
import { databasePageCount } from './usage';
import { addView, deleteView, updateView } from './views';
import {
  DatabaseResponse,
  DatabaseRowResponse,
  DatabaseSharesResponse,
  DatabaseUsageResponse,
  DatabaseViewResponse,
  createViewBody,
  updateViewBody,
  viewParams,
  SharedDatabaseResponse,
  databaseShareBody,
  documentDatabaseParams,
  documentDatabasesParams,
  sharedDatabaseParams,
  sharedDatabaseQuery,
  createFieldBody,
  createRowBody,
  fieldParams,
  rowParams,
  updateFieldBody,
  updateRowBody,
  DatabaseSummaryListResponse,
  createDatabaseBody,
  databaseParams,
  updateDatabaseBody,
} from './model';
import {
  createDatabase,
  deleteDatabase,
  getDatabase,
  listDatabases,
  updateDatabase,
} from './service';
import { addField, deleteField, updateField } from './fields';
import { addRow, deleteRow, updateRow } from './rows';

type User = Parameters<typeof assertPermission>[1];

const mayEdit = (projectId: number, user: User) =>
  assertPermission(projectId, user, 'documents', 'edit').then(
    () => true,
    () => false,
  );

// The databases Docs pages show. They use the Docs permissions, and each one is open to
// whoever may open its home page (./access.ts).
export const databaseRoutes = new Elysia({ name: 'databases', detail: { tags: ['Documents'] } })
  .use(authContext)
  .use(guards)

  .get(
    '/projects/:projectKey/databases',
    ({ project, user }) => listDatabases(project.id, requireUser(user).id),
    {
      permission: ['documents', 'read'],
      feature: 'documents',
      response: { 200: DatabaseSummaryListResponse, ...accessErrors },
      detail: { summary: "List a project's databases" },
    },
  )

  .post(
    '/projects/:projectKey/databases',
    async ({ project, body, user, set }) => {
      const created = await createDatabase(project.id, requireUser(user).id, body);
      set.status = 201;
      return created;
    },
    {
      permission: ['documents', 'create'],
      feature: 'documents',
      body: createDatabaseBody,
      response: { 201: DatabaseResponse, ...commonErrors },
      detail: { summary: 'Create a database on a page' },
    },
  )

  .get(
    '/projects/:projectKey/databases/:databaseId',
    async ({ project, params, user }) =>
      getDatabase(
        project.id,
        params.databaseId,
        requireUser(user).id,
        await mayEdit(project.id, user),
      ),
    {
      permission: ['documents', 'read'],
      feature: 'documents',
      params: databaseParams,
      response: { 200: DatabaseResponse, ...commonErrors },
      detail: { summary: 'Get a database with its columns and rows' },
    },
  )

  .patch(
    '/projects/:projectKey/databases/:databaseId',
    ({ project, params, body, user }) =>
      updateDatabase(project.id, params.databaseId, requireUser(user).id, body),
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: databaseParams,
      body: updateDatabaseBody,
      response: { 200: DatabaseResponse, ...commonErrors },
      detail: { summary: 'Rename a database or move its home page' },
    },
  )

  .delete(
    '/projects/:projectKey/databases/:databaseId',
    async ({ project, params, user }) => {
      await deleteDatabase(project.id, params.databaseId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['documents', 'delete'],
      feature: 'documents',
      params: databaseParams,
      response: { ...commonErrors },
      detail: { summary: 'Delete a database and its rows' },
    },
  )

  .post(
    '/projects/:projectKey/databases/:databaseId/fields',
    async ({ project, params, body, user, set }) => {
      const userId = requireUser(user).id;
      await addField(project.id, params.databaseId, userId, body);
      set.status = 201;
      return getDatabase(project.id, params.databaseId, userId, true);
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: databaseParams,
      body: createFieldBody,
      response: { 201: DatabaseResponse, ...commonErrors },
      detail: { summary: 'Add a column to a database' },
    },
  )

  .patch(
    '/projects/:projectKey/databases/:databaseId/fields/:fieldId',
    async ({ project, params, body, user }) => {
      const userId = requireUser(user).id;
      await updateField(project.id, params.databaseId, params.fieldId, userId, body);
      return getDatabase(project.id, params.databaseId, userId, true);
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: fieldParams,
      body: updateFieldBody,
      response: { 200: DatabaseResponse, ...commonErrors },
      detail: { summary: 'Rename, reorder or change the options of a column' },
    },
  )

  .delete(
    '/projects/:projectKey/databases/:databaseId/fields/:fieldId',
    async ({ project, params, user }) => {
      await deleteField(project.id, params.databaseId, params.fieldId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: fieldParams,
      response: { ...commonErrors },
      detail: { summary: 'Delete a column and its cells' },
    },
  )

  .post(
    '/projects/:projectKey/databases/:databaseId/rows',
    async ({ project, params, body, user, set }) => {
      const row = await addRow(
        project.id,
        params.databaseId,
        requireUser(user).id,
        body.values ?? {},
      );
      set.status = 201;
      return row;
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: databaseParams,
      body: createRowBody,
      response: { 201: DatabaseRowResponse, ...commonErrors },
      detail: { summary: 'Add a row to a database' },
    },
  )

  .patch(
    '/projects/:projectKey/databases/:databaseId/rows/:rowId',
    ({ project, params, body, user }) =>
      updateRow(project.id, params.databaseId, params.rowId, requireUser(user).id, body.values),
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: rowParams,
      body: updateRowBody,
      response: { 200: DatabaseRowResponse, ...commonErrors },
      detail: { summary: 'Write cells of a row' },
    },
  )

  .delete(
    '/projects/:projectKey/databases/:databaseId/rows/:rowId',
    async ({ project, params, user }) => {
      await deleteRow(project.id, params.databaseId, params.rowId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: rowParams,
      response: { ...commonErrors },
      detail: { summary: 'Delete a row' },
    },
  )

  .post(
    '/projects/:projectKey/databases/:databaseId/views',
    async ({ project, params, body, user, set }) => {
      const view = await addView(project.id, params.databaseId, requireUser(user).id, body);
      set.status = 201;
      return view;
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: databaseParams,
      body: createViewBody,
      response: { 201: DatabaseViewResponse, ...commonErrors },
      detail: { summary: 'Add a view to a database' },
    },
  )

  .patch(
    '/projects/:projectKey/databases/:databaseId/views/:viewId',
    ({ project, params, body, user }) =>
      updateView(project.id, params.databaseId, params.viewId, requireUser(user).id, body),
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: viewParams,
      body: updateViewBody,
      response: { 200: DatabaseViewResponse, ...commonErrors },
      detail: { summary: 'Rename a view or change its filters, sorting and columns' },
    },
  )

  .delete(
    '/projects/:projectKey/databases/:databaseId/views/:viewId',
    async ({ project, params, user }) => {
      await deleteView(project.id, params.databaseId, params.viewId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: viewParams,
      response: { ...commonErrors },
      detail: { summary: 'Delete a view' },
    },
  )

  .get(
    '/projects/:projectKey/databases/:databaseId/usage',
    async ({ project, params, user }) => {
      await requireDatabase(project.id, params.databaseId, requireUser(user).id);
      return { pages: await databasePageCount(project.id, params.databaseId) };
    },
    {
      permission: ['documents', 'read'],
      feature: 'documents',
      params: databaseParams,
      response: { 200: DatabaseUsageResponse, ...commonErrors },
      detail: { summary: 'Count the pages that show a database' },
    },
  )

  .get(
    '/projects/:projectKey/documents/:documentId/database-shares',
    ({ project, params, user }) =>
      listDatabaseShares(project.id, params.documentId, requireUser(user).id),
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: documentDatabasesParams,
      response: { 200: DatabaseSharesResponse, ...commonErrors },
      detail: { summary: "List the databases a page's public link shows" },
    },
  )

  .put(
    '/projects/:projectKey/documents/:documentId/database-shares/:databaseId',
    async ({ project, params, body, user }) => {
      await setDatabaseShare(
        project.id,
        params.documentId,
        params.databaseId,
        requireUser(user).id,
        body.shared,
      );
      return noContent();
    },
    {
      permission: ['documents', 'edit'],
      feature: 'documents',
      params: documentDatabaseParams,
      body: databaseShareBody,
      response: { ...commonErrors, ...errors(409) },
      detail: { summary: "Show or hide a database's rows on a page's public link" },
    },
  )

  .get(
    '/share/document/:token/databases/:databaseId',
    async ({ params, query }) => {
      const shared = await getSharedDatabase(params.token, query.documentId, params.databaseId);
      if (!shared) throw new HttpError(404, 'Not found');
      return shared;
    },
    {
      params: sharedDatabaseParams,
      query: sharedDatabaseQuery,
      response: { 200: SharedDatabaseResponse, ...errors(400, 404) },
      detail: { summary: 'Get a database a shared page shows' },
    },
  );
