import { Elysia, t } from 'elysia';
import { requireGod } from '#shared/access';
import { authContext } from '#shared/auth-context';
import { guards } from '#shared/guards';
import { HttpError } from '#shared/lib';
import { noContent } from '#shared/http';
import { errors } from '#shared/responses';
import { cancelLogin, loginPending, startLogin, submitCode } from './login';
import { createEndpointToken, listEndpointTokens, revokeEndpointToken } from './endpoint-token';
import { currentStatus, disconnect } from './store';

const Status = t.Object({
  connected: t.Boolean(),
  email: t.Nullable(t.String()),
  expiresAt: t.Nullable(t.String()),
  signingIn: t.Boolean(),
});

const EndpointToken = t.Object({
  id: t.String(),
  name: t.String(),
  createdAt: t.String(),
  expiresAt: t.Nullable(t.String()),
});
const Endpoint = t.Object({ url: t.String(), tokens: t.Array(EndpointToken) });

const endpointUrl = () => `${(process.env.API_URL ?? '').replace(/\/+$/, '')}/v1`;

const status = async () => ({ ...(await currentStatus()), signingIn: loginPending() });

// The instance's Claude Code sign-in, owner only. The owner starts a sign-in, opens the address
// it returns, and gives back the code the page shows.
export const claudeCodeRoutes = new Elysia({
  name: 'pro-claude-code',
  detail: { tags: ['AI Agents'] },
})
  .use(authContext)
  .use(guards)

  .get('/god/claude-code', async ({ user }) => (requireGod(user), status()), {
    response: { 200: Status, ...errors(401, 403) },
    detail: { summary: 'Read the Claude Code sign-in of the instance' },
  })

  .get('/god/claude-code/login', ({ user }) => (requireGod(user), { signingIn: loginPending() }), {
    response: { 200: t.Object({ signingIn: t.Boolean() }), ...errors(401, 403) },
    detail: { summary: 'Tell whether a Claude Code sign-in is waiting' },
  })

  .post(
    '/god/claude-code/login',
    async ({ user }) => ({ url: await startLogin(requireGod(user).id) }),
    {
      response: { 200: t.Object({ url: t.String() }), ...errors(401, 403, 502) },
      detail: { summary: 'Start a Claude Code sign-in and return the address to open' },
    },
  )

  .post(
    '/god/claude-code/login/code',
    async ({ user, body }) => {
      requireGod(user);
      await submitCode(body.code);
      return status();
    },
    {
      body: t.Object({ code: t.String({ minLength: 1, maxLength: 500 }) }),
      response: { 200: Status, ...errors(400, 401, 403, 409) },
      detail: { summary: 'Give the code the Claude Code sign-in page showed' },
    },
  )

  .delete(
    '/god/claude-code/login',
    async ({ user }) => {
      requireGod(user);
      await cancelLogin();
      return noContent();
    },
    {
      response: { 204: t.Void(), ...errors(401, 403) },
      detail: { summary: 'Cancel a Claude Code sign-in that is waiting for its code' },
    },
  )

  .delete(
    '/god/claude-code',
    async ({ user }) => {
      requireGod(user);
      await disconnect();
      return noContent();
    },
    {
      response: { 204: t.Void(), ...errors(401, 403) },
      detail: { summary: 'Sign Claude Code out of this instance' },
    },
  )
  .get(
    '/god/claude-code/endpoint',
    async ({ user }) => (
      requireGod(user),
      { url: endpointUrl(), tokens: await listEndpointTokens() }
    ),
    {
      response: { 200: Endpoint, ...errors(401, 403) },
      detail: { summary: 'Read the OpenAI-style endpoint on the Claude Code sign-in' },
    },
  )

  .post(
    '/god/claude-code/endpoint/tokens',
    async ({ user, body }) => (
      requireGod(user),
      createEndpointToken(body.name.trim(), body.expiresIn)
    ),
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 100, pattern: '\\S' }),
        expiresIn: t.Union([
          t.Literal('1m'),
          t.Literal('3m'),
          t.Literal('6m'),
          t.Literal('1y'),
          t.Literal('never'),
        ]),
      }),
      response: {
        200: t.Object({ id: t.String(), token: t.String() }),
        ...errors(401, 403, 409),
      },
      detail: { summary: 'Make a token of the endpoint; the token is returned this once' },
    },
  )

  .delete(
    '/god/claude-code/endpoint/tokens/:id',
    async ({ user, params }) => {
      requireGod(user);
      if (!(await revokeEndpointToken(params.id))) throw new HttpError(404, 'Token not found');
      return noContent();
    },
    {
      params: t.Object({ id: t.String() }),
      response: { 204: t.Void(), ...errors(401, 403, 404) },
      detail: { summary: 'Revoke a token of the endpoint' },
    },
  );
