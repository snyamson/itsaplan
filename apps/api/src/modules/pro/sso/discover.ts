import { assertPublicHttpUrl, pinnedFetch, ResponseTooLargeError } from '#shared/net';
import { HttpError } from '#shared/lib';

export interface Endpoints {
  issuer: string;
  discoveryEndpoint: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  jwksEndpoint: string;
  userInfoEndpoint?: string;
  tokenEndpointAuthentication: 'client_secret_basic' | 'client_secret_post';
}

const text = (value: unknown) => (typeof value === 'string' ? value : undefined);

async function publicUrl(raw: string): Promise<URL> {
  const url = await assertPublicHttpUrl(raw);
  if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') {
    throw new HttpError(400, 'The provider addresses must use https');
  }
  return url;
}

// Reads the provider's discovery document. A workspace owner names the address, so it is
// fetched only from a public host, and every address in it must be public too.
export async function discoverEndpoints(rawIssuer: string): Promise<Endpoints> {
  const issuer = rawIssuer.trim().replace(/\/+$/, '');
  const discoveryEndpoint = `${issuer}/.well-known/openid-configuration`;
  const url = await publicUrl(discoveryEndpoint);
  let doc: Record<string, unknown>;
  try {
    const response = await pinnedFetch(url.toString(), {
      timeoutMs: 8000,
      maxBytes: 256 * 1024,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new HttpError(400, 'The provider has no discovery document there');
    doc = (await response.json()) as Record<string, unknown>;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof ResponseTooLargeError)
      throw new HttpError(400, 'The provider answered too much');
    throw new HttpError(400, 'The provider did not answer with a discovery document');
  }

  if (text(doc.issuer)?.replace(/\/+$/, '') !== issuer) {
    throw new HttpError(400, 'The provider names a different issuer than the one entered');
  }
  const authorizationEndpoint = text(doc.authorization_endpoint);
  const tokenEndpoint = text(doc.token_endpoint);
  const jwksEndpoint = text(doc.jwks_uri);
  if (!authorizationEndpoint || !tokenEndpoint || !jwksEndpoint) {
    throw new HttpError(400, 'The provider leaves out an address the sign-in needs');
  }
  const userInfoEndpoint = text(doc.userinfo_endpoint);
  for (const address of [authorizationEndpoint, tokenEndpoint, jwksEndpoint, userInfoEndpoint]) {
    if (address) await publicUrl(address);
  }
  const methods = Array.isArray(doc.token_endpoint_auth_methods_supported)
    ? doc.token_endpoint_auth_methods_supported
    : ['client_secret_basic'];
  return {
    issuer,
    discoveryEndpoint,
    authorizationEndpoint,
    tokenEndpoint,
    jwksEndpoint,
    userInfoEndpoint,
    tokenEndpointAuthentication: methods.includes('client_secret_basic')
      ? 'client_secret_basic'
      : 'client_secret_post',
  };
}
