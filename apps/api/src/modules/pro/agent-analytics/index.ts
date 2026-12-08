import { Elysia } from 'elysia';
import { projectsWithPermission } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { errors } from '#shared/responses';
import { analyticsQuery, workspaceAnalyticsQuery } from '#modules/agents/core/model';
import {
  onlyProjects,
  queryProjectIds,
  workspaceScope,
} from '#modules/agents/core/runtime/analytics';
import { teamParams } from '#modules/teams/model';
import { workspaceParams } from '#modules/workspaces/model';
import { AgentBreakdownResponse } from './model';
import { getAgentBreakdown } from './service';

const DEFAULT_DAYS = 30;

export const agentBreakdownRoutes = new Elysia({
  name: 'agent-breakdown',
  detail: { tags: ['AI Agents'] },
})
  .use(authContext)
  .use(guards)

  .get(
    '/teams/:teamId/agent-analytics/breakdown',
    async ({ membership, query }) => {
      const scope = {
        teamIds: [membership.teamId],
        projectIds: await projectsWithPermission(membership, 'agent_usage', 'read'),
      };
      return getAgentBreakdown(
        onlyProjects(scope, queryProjectIds(query.projectIds)),
        query.days ?? DEFAULT_DAYS,
      );
    },
    {
      params: teamParams,
      query: analyticsQuery,
      teamPermission: ['agent_usage', 'read'],
      response: { 200: AgentBreakdownResponse, ...errors(400, 401, 403, 404) },
      detail: {
        summary: 'Read the agent spend breakdown of a team',
        description:
          'Spend by person, trigger and schedule, the tools called and the run time per ' +
          'day, over the projects the caller reads the agent dashboard for.',
      },
    },
  )

  .get(
    '/workspaces/:workspaceId/agent-analytics/breakdown',
    async ({ standing, query }) =>
      getAgentBreakdown(await workspaceScope(standing.workspaceId), query.days ?? DEFAULT_DAYS),
    {
      workspaceManager: true,
      params: workspaceParams,
      query: workspaceAnalyticsQuery,
      response: { 200: AgentBreakdownResponse, ...errors(400, 401, 403, 404) },
      detail: {
        summary: 'Read the agent spend breakdown of a workspace',
        description: 'The breakdown over every team of a workspace you manage.',
      },
    },
  );
