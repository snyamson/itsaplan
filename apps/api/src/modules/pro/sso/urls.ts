// The addresses the identity provider is given. They follow the api's public address, and
// the provider's id is fixed per workspace, so they survive a change of its settings.
const apiBase = () => `${(process.env.API_URL ?? '').replace(/\/+$/, '')}/api/auth`;

export const providerIdOf = (workspaceId: number) => `ws-${workspaceId}`;
export const acsUrl = (providerId: string) => `${apiBase()}/sso/saml2/sp/acs/${providerId}`;
export const spEntityId = (providerId: string) =>
  `${apiBase()}/sso/saml2/sp/metadata?providerId=${providerId}`;
export const redirectUri = (providerId: string) => `${apiBase()}/sso/callback/${providerId}`;
