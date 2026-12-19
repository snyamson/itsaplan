import { Elysia, t } from 'elysia';
import { addFavorite, removeFavorite } from '#modules/favorites/service';
import { requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { paginate } from '#shared/pagination';
import { idList } from '#shared/schemas';
import { accessErrors, commonErrors, errors } from '#shared/responses';
import {
  acrossQuery,
  AcrossRunsResponse,
  acrossRunsQuery,
  AcrossWorkflowsResponse,
  favoriteBody,
  runBody,
  runPageQuery,
  runParams,
  RunDetailResponse,
  RunPageResponse,
  StartedRunResponse,
  workflowBody,
  workflowParams,
  WorkflowResponse,
} from './model';
import { WORKFLOW_FAVORITE } from './favorites';
import { listRunsAcross, listWorkflowsAcross } from './overview';
import {
  cancelWorkflowRun,
  createWorkflow,
  deleteWorkflow,
  getRun,
  getWorkflow,
  listRuns,
  listWorkflows,
  renewWebhook,
  runByHand,
  updateWorkflow,
} from './service';

const scopeOf = (project: { id: number; teamId: number }, userId: string) => ({
  projectId: project.id,
  teamId: project.teamId,
  userId,
});

// Workflows are agent work set up per project, so they take the permissions of schedules.
export const workflowRoutes = new Elysia({
  name: 'pro-workflows',
  detail: { tags: ['Agent Schedules'] },
})
  .use(authContext)
  .use(guards)

  .get(
    '/workflows',
    ({ user, query }) =>
      paginate(query, (window) =>
        listWorkflowsAcross(
          requireUser(user).id,
          { workspaceId: query.workspaceId, projectIds: idList(query.projectIds) },
          window,
        ),
      ),
    {
      query: acrossQuery,
      response: { 200: AcrossWorkflowsResponse, ...errors(400, 401) },
      detail: {
        summary: 'List the workflows of several projects',
        description:
          'The workflows of a workspace, or of the projects named, that you may read, each ' +
          'with its project and how its latest run ended.',
      },
    },
  )

  .get(
    '/workflow-runs',
    ({ user, query }) =>
      paginate(query, (window) =>
        listRunsAcross(
          requireUser(user).id,
          { workspaceId: query.workspaceId, projectIds: idList(query.projectIds) },
          window,
          query.workflowId,
        ),
      ),
    {
      query: acrossRunsQuery,
      response: { 200: AcrossRunsResponse, ...errors(400, 401) },
      detail: { summary: 'List the newest workflow runs of several projects' },
    },
  )

  .get(
    '/projects/:projectKey/workflows',
    ({ project, user }) => listWorkflows(project.id, requireUser(user).id),
    {
      permission: ['agent_schedules', 'read'],
      response: { 200: t.Array(WorkflowResponse), ...accessErrors },
      detail: { summary: 'List workflows' },
    },
  )

  .put(
    '/projects/:projectKey/workflows/:workflowId/favorite',
    async ({ project, params, body, user }) => {
      await getWorkflow(project.id, params.workflowId);
      const userId = requireUser(user).id;
      if (body.isFavorite) await addFavorite(userId, WORKFLOW_FAVORITE, params.workflowId);
      else await removeFavorite(userId, WORKFLOW_FAVORITE, params.workflowId);
      return noContent();
    },
    {
      permission: ['agent_schedules', 'read'],
      params: workflowParams,
      body: favoriteBody,
      response: { 204: t.Void(), ...accessErrors },
      detail: { summary: 'Add a workflow to your favorites or remove it' },
    },
  )

  .post(
    '/projects/:projectKey/workflows',
    async ({ project, user, body, set }) => {
      const created = await createWorkflow(body, scopeOf(project, requireUser(user).id));
      set.status = 201;
      return created;
    },
    {
      permission: ['agent_schedules', 'create'],
      body: workflowBody,
      response: { 201: WorkflowResponse, ...commonErrors },
      detail: {
        summary: 'Create a workflow',
        description:
          'Agents that work one after another. With the webhook trigger the answer holds the ' +
          'address to call, which is not shown again.',
      },
    },
  )

  .put(
    '/projects/:projectKey/workflows/:workflowId',
    ({ project, user, params, body }) =>
      updateWorkflow(params.workflowId, body, scopeOf(project, requireUser(user).id)),
    {
      permission: ['agent_schedules', 'edit'],
      params: workflowParams,
      body: workflowBody,
      response: { 200: WorkflowResponse, ...commonErrors },
      detail: { summary: 'Update a workflow' },
    },
  )

  .delete(
    '/projects/:projectKey/workflows/:workflowId',
    async ({ project, user, params }) => {
      await deleteWorkflow(project.id, params.workflowId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['agent_schedules', 'delete'],
      params: workflowParams,
      response: { ...accessErrors },
      detail: { summary: 'Delete a workflow and its run history' },
    },
  )

  .post(
    '/projects/:projectKey/workflows/:workflowId/webhook',
    ({ project, user, params }) =>
      renewWebhook(params.workflowId, scopeOf(project, requireUser(user).id)),
    {
      permission: ['agent_schedules', 'edit'],
      params: workflowParams,
      response: { 200: WorkflowResponse, ...commonErrors },
      detail: { summary: "Replace a workflow's webhook address" },
    },
  )

  .post(
    '/projects/:projectKey/workflows/:workflowId/runs',
    async ({ project, user, params, body, set }) => {
      const runId = await runByHand(
        params.workflowId,
        body,
        scopeOf(project, requireUser(user).id),
      );
      set.status = 201;
      return { runId };
    },
    {
      permission: ['agent_schedules', 'edit'],
      params: workflowParams,
      body: runBody,
      response: { 201: StartedRunResponse, ...commonErrors },
      detail: { summary: 'Run a workflow' },
    },
  )

  .get(
    '/projects/:projectKey/workflows/:workflowId/runs',
    ({ project, params, query }) =>
      paginate(query, (window) => listRuns(project.id, params.workflowId, window)),
    {
      permission: ['agent_schedules', 'read'],
      params: workflowParams,
      query: runPageQuery,
      response: { 200: RunPageResponse, ...accessErrors },
      detail: { summary: 'List the runs of a workflow' },
    },
  )

  .get(
    '/projects/:projectKey/workflow-runs/:runId',
    ({ project, params }) => getRun(project.id, params.runId),
    {
      permission: ['agent_schedules', 'read'],
      params: runParams,
      response: { 200: RunDetailResponse, ...accessErrors },
      detail: { summary: 'Read a workflow run and its steps' },
    },
  )

  .post(
    '/projects/:projectKey/workflow-runs/:runId/cancel',
    async ({ project, user, params }) => {
      await cancelWorkflowRun(project.id, params.runId, requireUser(user).id);
      return noContent();
    },
    {
      permission: ['agent_schedules', 'edit'],
      params: runParams,
      response: { ...accessErrors, ...errors(409) },
      detail: { summary: 'Cancel a workflow run' },
    },
  );
