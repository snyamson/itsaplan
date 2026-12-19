import { Elysia } from 'elysia';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { workspaceParams } from '#modules/workspaces/model';
import { requireUser } from '#shared/access';
import { commonErrors, errors } from '#shared/responses';
import { CompareResponse, TimeReportResponse, compareQuery, timeQuery } from './model';
import { compareProjects } from './compare';
import { getTimeReport } from './service';

// The part of the project reports the core has no route for. The other tabs read the
// project's analytics and cycle routes.
export const reportRoutes = new Elysia({ name: 'pro-reports', detail: { tags: ['Analytics'] } })
  .use(authContext)
  .use(guards)

  .get(
    '/projects/:projectKey/reports/time',
    ({ project, query }) => getTimeReport(project.id, query.days ?? 30),
    {
      query: timeQuery,
      permission: ['dashboards', 'read'],
      response: { 200: TimeReportResponse, ...commonErrors },
      detail: {
        summary: 'Get the time report of a project',
        description:
          'How long the issues completed in the window spent in each started column, and the ' +
          'minutes each person logged on the work in it.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/reports/compare',
    ({ user, params, query }) =>
      compareProjects(requireUser(user).id, params.workspaceId, {
        days: query.days ?? 30,
        source: query.source,
      }),
    {
      params: workspaceParams,
      query: compareQuery,
      response: { 200: CompareResponse, ...errors(400, 401) },
      detail: {
        summary: 'Compare the projects of a workspace',
        description:
          'What each project holds and did over a window, with its team, and how many issues ' +
          'came from each source. Only the projects whose dashboards you may read.',
      },
    },
  );
