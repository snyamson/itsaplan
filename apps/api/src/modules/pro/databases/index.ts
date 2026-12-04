import { Elysia } from 'elysia';
import { assertPermission, requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { accessErrors, commonErrors } from '#shared/responses';
import {
  DatabaseResponse,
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
  );
