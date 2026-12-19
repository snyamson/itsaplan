import { Elysia, t } from 'elysia';
import { requireGod, requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { paginate } from '#shared/pagination';
import { errors } from '#shared/responses';
import { WorkspaceResponse, workspaceParams } from '#modules/workspaces/model';
import { createOwnWorkspace, getWorkspace, workspaceCreation } from '#modules/workspaces/service';
import { brandRoutes } from './brand';
import { agentBreakdownRoutes } from './agent-analytics';
import { budgetRoutes } from './budgets';
import { httpToolRoutes } from './http-tools';
import { customToolRoutes } from './custom-tools';
import { claudeCodeRoutes } from './claude-code';
import { workflowRoutes } from './workflows';
import { documentTemplateRoutes } from './doc-templates';
import { formRoutes } from './forms';
import { ssoRoutes } from './sso';
import { guestAccessRoutes } from './guests';
import { reportRoutes } from './reports';
import { exportAuditEvents, listAuditEvents, type AuditScope } from './audit-log';
import { getWorkspaceDashboard } from './dashboard';
import { databaseRoutes } from './databases';
import { vaultRoutes } from './vault';
import { listEmailDomains, setEmailDomains } from './email-domains';
import {
  AuditLogResponse,
  EmailDomainsResponse,
  WorkspaceCreationResponse,
  WorkspaceDashboardResponse,
  auditExportQuery,
  auditLogQuery,
  createWorkspaceBody,
  dashboardQuery,
  emailDomainsBody,
} from './model';

function csv(body: string, name: string): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  });
}

const exportName = (scope: AuditScope) =>
  `audit-log-${scope === 'instance' ? 'instance' : `workspace-${scope.workspaceId}`}-${new Date().toISOString().slice(0, 10)}.csv`;

// The routes of the Pro features: workspaces a person creates beside the one sign-up made
// them, up to the owned workspace limit that ./install.ts lifts; the dashboard of a
// workspace; and the audit log that ./audit.ts writes, read per workspace by its managers
// and for the instance by its owner.
export const proRoutes = new Elysia({ name: 'pro', detail: { tags: ['Workspaces'] } })
  .use(authContext)
  .use(guards)
  .use(databaseRoutes)
  .use(vaultRoutes)
  .use(agentBreakdownRoutes)
  .use(budgetRoutes)
  .use(httpToolRoutes)
  .use(customToolRoutes)
  .use(claudeCodeRoutes)
  .use(workflowRoutes)
  .use(formRoutes)
  .use(documentTemplateRoutes)
  .use(ssoRoutes)
  .use(guestAccessRoutes)
  .use(reportRoutes)
  .use(brandRoutes)

  .get('/workspaces/creation', ({ user }) => workspaceCreation(requireUser(user)), {
    response: { 200: WorkspaceCreationResponse, ...errors(401) },
    detail: {
      summary: 'Check workspace creation',
      description:
        'Whether you may create a workspace, and if not, why: the instance keeps workspaces ' +
        'to its owner, or you own as many as one person may.',
    },
  })

  .post(
    '/workspaces',
    async ({ user, body, set }) => {
      const workspaceId = await createOwnWorkspace(requireUser(user), body.name);
      set.status = 201;
      return getWorkspace(workspaceId, 'owner');
    },
    {
      body: createWorkspaceBody,
      response: { 201: WorkspaceResponse, ...errors(400, 401, 403, 409) },
      detail: {
        summary: 'Create a workspace',
        description: 'Create a workspace you own. It starts with no teams.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/dashboard',
    ({ standing, query }) => getWorkspaceDashboard(standing.workspaceId, query.days ?? 30),
    {
      workspaceManager: true,
      params: workspaceParams,
      query: dashboardQuery,
      response: { 200: WorkspaceDashboardResponse, ...errors(400, 401, 404) },
      detail: {
        summary: 'Get the dashboard of a workspace',
        description:
          'What the teams and projects of the workspace did over a window, with the counts ' +
          'that describe it now. Its owner and admins only.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/email-domains',
    async ({ standing }) => ({ domains: await listEmailDomains(standing.workspaceId) }),
    {
      workspaceOwner: true,
      params: workspaceParams,
      response: { 200: EmailDomainsResponse, ...errors(401, 403, 404) },
      detail: {
        summary: 'List the email domains of a workspace',
        description:
          'The domains whose addresses its teams invite and its SCIM provisions. None means ' +
          "the instance's rules apply. Its owner only.",
      },
    },
  )

  .put(
    '/workspaces/:workspaceId/email-domains',
    async ({ standing, body }) => ({
      domains: await setEmailDomains(standing.workspaceId, body.domains),
    }),
    {
      workspaceOwner: true,
      params: workspaceParams,
      body: emailDomainsBody,
      response: { 200: EmailDomainsResponse, ...errors(400, 401, 403, 404) },
      detail: {
        summary: 'Set the email domains of a workspace',
        description:
          'Replace the domains. People already in its teams keep their access. Its owner only.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/audit-log',
    ({ standing, query }) =>
      paginate(query, (window) =>
        listAuditEvents({ workspaceId: standing.workspaceId }, query, window),
      ),
    {
      workspaceManager: true,
      params: workspaceParams,
      query: auditLogQuery,
      response: { 200: AuditLogResponse, ...errors(400, 401, 404) },
      detail: {
        tags: ['Audit log'],
        summary: 'List the audit log of a workspace',
        description:
          'Who changed what in the workspace, its teams and projects, newest first, and the ' +
          'sign-ins of its people. Its owner and admins only.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/audit-log/export',
    async ({ standing, query }) => {
      const scope = { workspaceId: standing.workspaceId };
      return csv(await exportAuditEvents(scope, query), exportName(scope));
    },
    {
      workspaceManager: true,
      params: workspaceParams,
      query: auditExportQuery,
      response: { 200: t.String(), ...errors(400, 401, 404) },
      detail: {
        tags: ['Audit log'],
        summary: 'Export the audit log of a workspace',
        description: 'The filtered log as CSV, the newest 10,000 events.',
      },
    },
  )

  .get(
    '/god/audit-log',
    ({ user, query }) => {
      requireGod(user);
      return paginate(query, (window) => listAuditEvents('instance', query, window));
    },
    {
      query: auditLogQuery,
      response: { 200: AuditLogResponse, ...errors(400, 401, 403) },
      detail: {
        tags: ['Audit log'],
        summary: 'List the audit log of the instance',
        description: 'Every event of every workspace and of the instance. Its owner only.',
      },
    },
  )

  .get(
    '/god/audit-log/export',
    async ({ user, query }) => {
      requireGod(user);
      return csv(await exportAuditEvents('instance', query), exportName('instance'));
    },
    {
      query: auditExportQuery,
      response: { 200: t.String(), ...errors(400, 401, 403) },
      detail: {
        tags: ['Audit log'],
        summary: 'Export the audit log of the instance',
        description: 'The filtered log as CSV, the newest 10,000 events.',
      },
    },
  );
