import { Elysia } from 'elysia';
import { requireUser } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { HttpError } from '#shared/lib';
import { getMcpClientRequest, getMcpOAuthToken } from '#shared/mcp-request';
import { errors } from '#shared/responses';
import {
  saveVaultBody,
  vaultCopyParams,
  VaultCopyListResponse,
  VaultCopyResponse,
  VaultResponse,
  VaultSavedResponse,
} from './model';
import { getVault, getVaultCopy, listVaultCopies, saveVault } from './service';

// A leaked API key or an assistant's token must not reach, replace or wipe a vault.
function requireBrowser(request: Request) {
  if (
    request.headers.has('x-api-key') ||
    request.headers.has('authorization') ||
    getMcpClientRequest(request) ||
    getMcpOAuthToken(request)
  ) {
    throw new HttpError(403, 'The vault opens in a signed-in browser only');
  }
}

// The caller's own vault. No route takes another person's id, and none is an MCP tool.
export const vaultRoutes = new Elysia({ name: 'pro-vault', detail: { tags: ['Vault'] } })
  .use(authContext)

  .get(
    '/vault',
    ({ user, request }) => {
      requireBrowser(request);
      return getVault(requireUser(user).id);
    },
    {
      response: { 200: VaultResponse, ...errors(401, 403) },
      detail: { summary: 'Read your sealed vault' },
    },
  )

  .get(
    '/vault/history',
    ({ user, request }) => {
      requireBrowser(request);
      return listVaultCopies(requireUser(user).id);
    },
    {
      response: { 200: VaultCopyListResponse, ...errors(401, 403) },
      detail: { summary: 'List the earlier copies of your vault' },
    },
  )

  .get(
    '/vault/history/:version',
    ({ user, request, params }) => {
      requireBrowser(request);
      return getVaultCopy(requireUser(user).id, params.version);
    },
    {
      params: vaultCopyParams,
      response: { 200: VaultCopyResponse, ...errors(400, 401, 403, 404) },
      detail: { summary: 'Read an earlier copy of your vault, still sealed' },
    },
  )

  .put(
    '/vault',
    ({ user, request, body }) => {
      requireBrowser(request);
      return saveVault(requireUser(user).id, body.version, body.file);
    },
    {
      body: saveVaultBody,
      response: { 200: VaultSavedResponse, ...errors(400, 401, 403, 409) },
      detail: { summary: 'Save your sealed vault' },
    },
  );
