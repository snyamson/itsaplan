import { Elysia } from 'elysia';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { commonErrors } from '#shared/responses';
import { TimeReportResponse, timeQuery } from './model';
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
  );
