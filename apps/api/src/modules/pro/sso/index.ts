import { Elysia, t } from 'elysia';
import { workspaceParams } from '#modules/workspaces/model';
import { requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { ssoBody, SsoResponse } from './model';
import { getSso, removeSso, saveSso, verifyDomain } from './provider';

// The workspace owner's side of single sign-on. The sign-in itself is better-auth's
// plugin, wired in ./install.ts.
export const ssoRoutes = new Elysia({ name: 'pro-sso', detail: { tags: ['Single sign-on'] } })
  .use(authContext)
  .use(guards)

  .get('/workspaces/:workspaceId/sso', ({ standing }) => getSso(standing.workspaceId), {
    workspaceOwner: true,
    params: workspaceParams,
    response: { 200: SsoResponse, ...errors(401, 403, 404) },
    detail: { summary: "Read a workspace's identity provider" },
  })

  .put(
    '/workspaces/:workspaceId/sso',
    ({ standing, user, body }) => saveSso(standing.workspaceId, requireUser(user).id, body),
    {
      workspaceOwner: true,
      params: workspaceParams,
      body: ssoBody,
      response: { 200: SsoResponse, ...errors(400, 401, 403, 404, 409) },
      detail: { summary: "Set a workspace's identity provider" },
    },
  )

  .post(
    '/workspaces/:workspaceId/sso/verify',
    ({ standing }) => verifyDomain(standing.workspaceId),
    {
      workspaceOwner: true,
      params: workspaceParams,
      response: { 200: SsoResponse, ...errors(400, 401, 403, 404, 409) },
      detail: { summary: "Check the DNS record that proves a workspace's domain" },
    },
  )

  .delete(
    '/workspaces/:workspaceId/sso',
    async ({ standing }) => {
      await removeSso(standing.workspaceId);
      return noContent();
    },
    {
      workspaceOwner: true,
      params: workspaceParams,
      response: { 204: t.Void(), ...errors(401, 403, 404) },
      detail: { summary: "Remove a workspace's identity provider" },
    },
  );
