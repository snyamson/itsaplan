import { Elysia, t } from 'elysia';
import { mcpTool } from '#mcp/generate';
import { attachmentObjectResponse } from '#modules/attachments/storage';
import { workspaceParams } from '#modules/workspaces/model';
import { requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { paginate } from '#shared/pagination';
import { idList } from '#shared/schemas';
import { accessErrors, commonErrors, errors } from '#shared/responses';
import {
  acrossQuery,
  AcrossResponse,
  fileParams,
  formBody,
  formParams,
  FormResponse,
  FormsResponse,
  logoBody,
  logoParams,
  mergeBody,
  portalBody,
  PortalResponse,
  RepliedResponse,
  replyBody,
  requestParams,
  requestsQuery,
  RequestDetailResponse,
  RequestPageResponse,
  RequestResponse,
  snoozeBody,
} from './model';
import { getPortal, setLogo, setPortal } from './portal';
import {
  acceptRequest,
  declineRequest,
  getRequest,
  getRequestFile,
  listRequests,
  listRequestsAcross,
  mergeRequest,
  replyToRequest,
  snoozeRequest,
  startRequest,
} from './requests';
import { createForm, deleteForm, listForms, updateForm } from './service';

// The team's side of the forms. Its admins set them up; whoever may edit work items
// handles what comes in, since a request holds a stranger's email address.
export const formRoutes = new Elysia({ name: 'pro-forms', detail: { tags: ['Forms'] } })
  .use(authContext)
  .use(guards)

  .get('/projects/:projectKey/forms', ({ project }) => listForms(project), {
    permission: ['work_items', 'edit'],
    response: { 200: FormsResponse, ...accessErrors },
    detail: { summary: 'List the public forms of a project' },
  })

  .post(
    '/projects/:projectKey/forms',
    async ({ project, body, set }) => {
      const created = await createForm(project.id, body);
      set.status = 201;
      return created;
    },
    {
      projectAdmin: true,
      body: formBody,
      response: { 201: FormResponse, ...commonErrors },
      detail: { summary: 'Create a public form' },
    },
  )

  .put(
    '/projects/:projectKey/forms/:formId',
    ({ project, params, body }) => updateForm(project.id, params.formId, body),
    {
      projectAdmin: true,
      params: formParams,
      body: formBody,
      response: { 200: FormResponse, ...commonErrors },
      detail: { summary: 'Change a public form' },
    },
  )

  .delete(
    '/projects/:projectKey/forms/:formId',
    async ({ project, params }) => {
      await deleteForm(project.id, params.formId);
      return noContent();
    },
    {
      projectAdmin: true,
      params: formParams,
      response: { 204: t.Void(), ...accessErrors },
      detail: { summary: 'Delete a public form' },
    },
  )

  .get(
    '/form-requests',
    ({ user, query, request }) =>
      paginate(query, (window) =>
        listRequestsAcross(
          requireUser(user).id,
          query.tab,
          { workspaceId: query.workspaceId, projectIds: idList(query.projectIds) },
          window,
          request.headers,
        ),
      ),
    {
      query: acrossQuery,
      response: { 200: AcrossResponse, ...errors(400, 401) },
      detail: {
        summary: 'List the requests of several projects',
        description:
          'The requests sent through forms to the projects of a workspace, or to the projects ' +
          'named, that you may handle: the ones you hold the edit permission on work items in. ' +
          'In an agent run, lists only the projects the run works in.',
        ...mcpTool('list_intake_requests_all_projects'),
      },
    },
  )

  .get(
    '/projects/:projectKey/form-requests',
    ({ project, query }) =>
      paginate(query, (window) => listRequests(project.id, query.tab, window)),
    {
      permission: ['work_items', 'edit'],
      query: requestsQuery,
      response: { 200: RequestPageResponse, ...accessErrors },
      detail: { summary: 'List the requests sent through forms' },
    },
  )

  .get(
    '/projects/:projectKey/form-requests/:requestId',
    ({ project, params }) => getRequest(project.id, params.requestId),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      response: { 200: RequestDetailResponse, ...accessErrors },
      detail: { summary: 'Read a request' },
    },
  )

  .get(
    '/projects/:projectKey/form-requests/:requestId/files/:fileId',
    async ({ project, params, request }) => {
      const file = await getRequestFile(project.id, params.requestId, params.fileId);
      return attachmentObjectResponse({ ...file, request, download: true });
    },
    {
      permission: ['work_items', 'edit'],
      params: fileParams,
      detail: { summary: 'Download a file sent with a request' },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/reply',
    ({ project, params, body, user }) =>
      replyToRequest(project, params.requestId, body.body, requireUser(user).id),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      body: replyBody,
      response: { 200: RepliedResponse, ...commonErrors },
      detail: {
        summary: 'Reply to a request',
        description: 'Shown on its private link, and emailed when the instance can send email.',
      },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/accept',
    ({ project, params }) => acceptRequest(project, params.requestId),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      response: { 200: RequestResponse, ...commonErrors, ...errors(413) },
      detail: { summary: 'Accept a request as a new issue' },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/merge',
    ({ project, params, body }) => mergeRequest(project, params.requestId, body.issueId),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      body: mergeBody,
      response: { 200: RequestResponse, ...commonErrors, ...errors(413) },
      detail: { summary: 'Merge a request into an issue' },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/decline',
    ({ project, params }) => declineRequest(project.id, params.requestId),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      response: { 200: RequestResponse, ...commonErrors },
      detail: { summary: 'Decline a request' },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/start',
    ({ project, params }) => startRequest(project.id, params.requestId),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      response: { 200: RequestResponse, ...commonErrors },
      detail: { summary: 'Mark a request as in progress' },
    },
  )

  .post(
    '/projects/:projectKey/form-requests/:requestId/snooze',
    ({ project, params, body }) => snoozeRequest(project.id, params.requestId, body.until),
    {
      permission: ['work_items', 'edit'],
      params: requestParams,
      body: snoozeBody,
      response: { 200: RequestResponse, ...commonErrors },
      detail: { summary: 'Put a request off until a date' },
    },
  )

  .get('/workspaces/:workspaceId/portal', ({ standing }) => getPortal(standing.workspaceId), {
    workspaceOwner: true,
    params: workspaceParams,
    response: { 200: PortalResponse, ...errors(401, 403, 404) },
    detail: { summary: "Read a workspace's portal settings" },
  })

  .put(
    '/workspaces/:workspaceId/portal',
    ({ standing, body }) => setPortal(standing.workspaceId, body),
    {
      workspaceOwner: true,
      params: workspaceParams,
      body: portalBody,
      response: { 200: PortalResponse, ...errors(400, 401, 403, 404, 409) },
      detail: { summary: "Set a workspace's portal" },
    },
  )

  .post(
    '/workspaces/:workspaceId/portal/logo/:theme',
    ({ standing, params, body }) => setLogo(standing.workspaceId, params.theme, body.file),
    {
      workspaceOwner: true,
      params: logoParams,
      body: logoBody,
      response: { 200: PortalResponse, ...errors(400, 401, 403, 404, 413) },
      detail: { summary: 'Upload a portal logo' },
    },
  )

  .delete(
    '/workspaces/:workspaceId/portal/logo/:theme',
    ({ standing, params }) => setLogo(standing.workspaceId, params.theme, null),
    {
      workspaceOwner: true,
      params: logoParams,
      response: { 200: PortalResponse, ...errors(401, 403, 404) },
      detail: { summary: 'Remove a portal logo' },
    },
  );
