import { Elysia, t } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { errors, commonErrors } from '#shared/responses';
import { teamParams } from '#modules/teams/model';
import {
  AvailableToolListResponse,
  EnabledToolResponse,
  PackageListResponse,
  PackageResponse,
  enableBody,
  grantsBody,
  packageParams,
  uploadBody,
} from './model';
import {
  availableTools,
  deletePackage,
  enableTool,
  listPackages,
  setGrants,
  uploadPackage,
} from './service';

// The files of custom AI tools are the instance owner's: they are uploaded, read and granted to
// teams in god mode. A team enables the tools it is granted, and they are then configured tools
// like any other.
export const customToolRoutes = new Elysia({
  name: 'pro-custom-tools',
  detail: { tags: ['AI Agents'] },
})
  .use(authContext)
  .use(guards)

  .get('/god/custom-tools', ({ user }) => (requireGod(user), listPackages()), {
    response: { 200: PackageListResponse, ...errors(401, 403) },
    detail: { summary: 'List the custom AI tool files' },
  })

  .post(
    '/god/custom-tools',
    async ({ user, body }) => {
      const owner = requireGod(user);
      return uploadPackage(owner.id, body.file.name, new Uint8Array(await body.file.arrayBuffer()));
    },
    {
      body: uploadBody,
      response: { 200: PackageResponse, ...errors(400, 401, 403, 413) },
      detail: {
        summary: 'Upload a custom AI tool file',
        description:
          'A TypeScript file written with @itsaplan/tools. The file is run once to read the ' +
          'tools it declares. One with the name of an uploaded file replaces it.',
      },
    },
  )

  .delete(
    '/god/custom-tools/:packageId',
    async ({ user, params }) => {
      requireGod(user);
      await deletePackage(params.packageId);
      return noContent();
    },
    {
      params: packageParams,
      response: { 204: t.Void(), ...errors(401, 403, 404) },
      detail: { summary: 'Delete a custom AI tool file and the tools made from it' },
    },
  )

  .put(
    '/god/custom-tools/:packageId/teams',
    ({ user, params, body }) => (requireGod(user), setGrants(params.packageId, body.teamIds)),
    {
      params: packageParams,
      body: grantsBody,
      response: { 200: PackageResponse, ...errors(400, 401, 403, 404) },
      detail: { summary: 'Set the teams that may use a custom AI tool file' },
    },
  )

  .get('/teams/:teamId/custom-tools', ({ membership }) => availableTools(membership.teamId), {
    params: teamParams,
    teamPermission: ['agent_tools', 'read'],
    response: { 200: AvailableToolListResponse, ...commonErrors },
    detail: { summary: 'List the custom AI tools a team may enable' },
  })

  .post(
    '/teams/:teamId/custom-tools',
    async ({ membership, body }) => ({
      agentToolId: await enableTool(membership.teamId, body.packageId, body.tool),
    }),
    {
      params: teamParams,
      body: enableBody,
      teamPermission: ['agent_tools', 'create'],
      response: { 200: EnabledToolResponse, ...commonErrors },
      detail: {
        summary: 'Enable a custom AI tool for a team',
        description:
          'Makes the configured tool of a custom tool the team is granted. It is then turned ' +
          'on for agents like any configured tool.',
      },
    },
  );
