import { t } from 'elysia';

const domain = t.String({
  pattern: '^([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\\.)+[a-zA-Z]{2,63}$',
});

export const ssoBody = t.Object({
  type: t.Union([t.Literal('saml'), t.Literal('oidc')]),
  domain,
  // The identity provider's own address and entity, as it gives them.
  saml: t.Optional(
    t.Object({
      entityId: t.String({ minLength: 1, maxLength: 500 }),
      signInUrl: t.String({ minLength: 1, maxLength: 500 }),
      certificate: t.String({ minLength: 1, maxLength: 20_000 }),
    }),
  ),
  oidc: t.Optional(
    t.Object({
      issuer: t.String({ minLength: 1, maxLength: 500 }),
      clientId: t.String({ minLength: 1, maxLength: 500 }),
      // Left empty on a change, the saved secret stays.
      clientSecret: t.String({ maxLength: 2000 }),
    }),
  ),
});

export const SsoResponse = t.Object({
  configured: t.Boolean(),
  type: t.Nullable(t.Union([t.Literal('saml'), t.Literal('oidc')])),
  domain: t.Nullable(t.String()),
  verified: t.Boolean(),
  // The DNS text record that proves the domain, until it is verified.
  proof: t.Nullable(t.Object({ host: t.String(), value: t.String() })),
  saml: t.Nullable(
    t.Object({ entityId: t.String(), signInUrl: t.String(), certificate: t.String() }),
  ),
  oidc: t.Nullable(t.Object({ issuer: t.String(), clientId: t.String(), hasSecret: t.Boolean() })),
  // What the identity provider is told about this app.
  acsUrl: t.String(),
  spEntityId: t.String(),
  redirectUri: t.String(),
});
