import { Elysia } from 'elysia';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { accessErrors, commonErrors } from '#shared/responses';
import { teamParams } from '#modules/teams/model';
import { toolParams } from '#modules/agents/tools/model';
import { httpToolBody, HttpToolResponse } from './model';
import { createHttpTool, getHttpTool, updateHttpTool } from './service';

// Listing, enabling and deleting an HTTP tool are the configured tool routes of the core.
export const httpToolRoutes = new Elysia({
  name: 'pro-http-tools',
  detail: { tags: ['AI Agents'] },
})
  .use(authContext)
  .use(guards)

  .get(
    '/teams/:teamId/http-tools/:agentToolId',
    ({ membership, params }) => getHttpTool(params.agentToolId, membership.teamId),
    {
      params: toolParams,
      teamPermission: ['agent_tools', 'read'],
      response: { 200: HttpToolResponse, ...accessErrors },
      detail: { summary: 'Read an HTTP tool' },
    },
  )

  .post(
    '/teams/:teamId/http-tools',
    async ({ membership, body, set }) => {
      const created = await createHttpTool(membership.teamId, body);
      set.status = 201;
      return created;
    },
    {
      params: teamParams,
      body: httpToolBody,
      teamPermission: ['agent_tools', 'create'],
      response: { 201: HttpToolResponse, ...commonErrors },
      detail: {
        summary: 'Create an HTTP tool',
        description:
          "A request to one of the team's HTTP API connections that agents can make, once the " +
          'tool is enabled on them.',
      },
    },
  )

  .put(
    '/teams/:teamId/http-tools/:agentToolId',
    ({ membership, params, body }) => updateHttpTool(params.agentToolId, membership.teamId, body),
    {
      params: toolParams,
      body: httpToolBody,
      teamPermission: ['agent_tools', 'edit'],
      response: { 200: HttpToolResponse, ...commonErrors },
      detail: { summary: 'Update an HTTP tool' },
    },
  );
