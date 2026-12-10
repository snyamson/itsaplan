import { and, eq, ne } from 'drizzle-orm';
import { db } from '@repo/db';
import { ssoProvider } from '@repo/db/schema/pro';
import { HttpError, pgErrorCode } from '#shared/lib';
import { discoverEndpoints } from './discover';
import { newProofToken, proofHost, proofIsPublished, proofValue } from './domain';
import { acsUrl, providerIdOf, redirectUri, spEntityId } from './urls';

type Row = typeof ssoProvider.$inferSelect;
interface SamlInput {
  entityId: string;
  signInUrl: string;
  certificate: string;
}
interface OidcInput {
  issuer: string;
  clientId: string;
  clientSecret: string;
}
export interface SsoInput {
  type: 'saml' | 'oidc';
  domain: string;
  saml?: SamlInput;
  oidc?: OidcInput;
}

const REDIRECT = 'urn:oasis:names:tc:SAML:2.0:bindings:HTTP-Redirect';

// What no address can match, held in `domain` while the claim is unproven.
const placeholder = (workspaceId: number) => `ws-${workspaceId}.pending.invalid`;
const claimed = (row: Row) => (row.domainVerified ? row.domain : (row.pendingDomain ?? row.domain));

async function rowOf(workspaceId: number): Promise<Row | undefined> {
  const [row] = await db.select().from(ssoProvider).where(eq(ssoProvider.workspaceId, workspaceId));
  return row;
}

// The signing certificate as the PEM the SAML library reads, from either form it is given.
function pem(certificate: string): string {
  const body = certificate.replace(/-----(BEGIN|END) CERTIFICATE-----/g, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+=*$/.test(body) || body.length < 100) {
    throw new HttpError(400, 'The signing certificate is not valid');
  }
  return `-----BEGIN CERTIFICATE-----\n${body.match(/.{1,64}/g)!.join('\n')}\n-----END CERTIFICATE-----`;
}

function samlConfig(providerId: string, input: SamlInput): string {
  let signIn: URL;
  try {
    signIn = new URL(input.signInUrl);
  } catch {
    throw new HttpError(400, 'The sign-in URL is not a web address');
  }
  if (!/^https?:$/.test(signIn.protocol)) throw new HttpError(400, 'The sign-in URL is not valid');
  const entityId = spEntityId(providerId);
  return JSON.stringify({
    issuer: entityId,
    entryPoint: signIn.toString(),
    cert: pem(input.certificate),
    callbackUrl: acsUrl(providerId),
    audience: entityId,
    wantAssertionsSigned: true,
    idpMetadata: {
      entityID: input.entityId.trim(),
      singleSignOnService: [{ Binding: REDIRECT, Location: signIn.toString() }],
    },
    spMetadata: { entityID: entityId },
  });
}

async function oidcConfig(input: OidcInput, secret: string): Promise<string> {
  const endpoints = await discoverEndpoints(input.issuer);
  return JSON.stringify({
    ...endpoints,
    clientId: input.clientId.trim(),
    clientSecret: secret,
    pkce: true,
    scopes: ['openid', 'email', 'profile'],
  });
}

export async function getSso(workspaceId: number) {
  const providerId = providerIdOf(workspaceId);
  const base = {
    acsUrl: acsUrl(providerId),
    spEntityId: spEntityId(providerId),
    redirectUri: redirectUri(providerId),
  };
  const row = await rowOf(workspaceId);
  if (!row) {
    return {
      configured: false,
      type: null,
      domain: null,
      verified: false,
      proof: null,
      saml: null,
      oidc: null,
      ...base,
    };
  }
  const saml = row.samlConfig ? JSON.parse(row.samlConfig) : null;
  const oidc = row.oidcConfig ? JSON.parse(row.oidcConfig) : null;
  return {
    configured: true,
    type: saml ? ('saml' as const) : ('oidc' as const),
    domain: claimed(row),
    verified: row.domainVerified,
    proof:
      !row.domainVerified && row.pendingDomain && row.domainToken
        ? { host: proofHost(row.pendingDomain), value: proofValue(row.domainToken) }
        : null,
    saml: saml
      ? {
          entityId: saml.idpMetadata.entityID as string,
          signInUrl: saml.entryPoint as string,
          certificate: saml.cert as string,
        }
      : null,
    oidc: oidc
      ? {
          issuer: oidc.issuer as string,
          clientId: oidc.clientId as string,
          hasSecret: Boolean(oidc.clientSecret),
        }
      : null,
    ...base,
  };
}

// Saves the workspace's provider. A change of the domain starts the proof again; any other
// change keeps it, since what the owner proved is the domain.
export async function saveSso(workspaceId: number, userId: string, input: SsoInput) {
  const config = input.type === 'saml' ? input.saml : input.oidc;
  if (!config) throw new HttpError(400, `The ${input.type} settings are missing`);
  const providerId = providerIdOf(workspaceId);
  const domain = input.domain.trim().toLowerCase();
  const previous = await rowOf(workspaceId);

  let saml: string | null = null;
  let oidc: string | null = null;
  let issuer: string;
  if (input.type === 'saml') {
    saml = samlConfig(providerId, input.saml!);
    issuer = input.saml!.entityId.trim();
  } else {
    const secret =
      input.oidc!.clientSecret ||
      (previous?.oidcConfig ? JSON.parse(previous.oidcConfig).clientSecret : '');
    if (!secret) throw new HttpError(400, 'The client secret is missing');
    oidc = await oidcConfig(input.oidc!, secret);
    issuer = input.oidc!.issuer.trim().replace(/\/+$/, '');
  }

  const sameDomain = previous !== undefined && claimed(previous) === domain;
  const proven = sameDomain && previous.domainVerified;
  const values = {
    issuer,
    samlConfig: saml,
    oidcConfig: oidc,
    userId,
    organizationId: String(workspaceId),
    domain: proven ? domain : placeholder(workspaceId),
    pendingDomain: proven ? null : domain,
    domainVerified: proven,
    domainToken: sameDomain ? previous.domainToken : newProofToken(),
  };
  try {
    if (previous) {
      await db.update(ssoProvider).set(values).where(eq(ssoProvider.workspaceId, workspaceId));
    } else {
      await db.insert(ssoProvider).values({ id: providerId, workspaceId, providerId, ...values });
    }
  } catch (error) {
    if (pgErrorCode(error) === '23505') {
      throw new HttpError(409, 'Another workspace has already verified that domain');
    }
    throw error;
  }
  return getSso(workspaceId);
}

export async function removeSso(workspaceId: number): Promise<void> {
  await db.delete(ssoProvider).where(eq(ssoProvider.workspaceId, workspaceId));
}

// Looks the proof up in the domain's DNS. It stays unverified when another workspace holds
// the domain verified, which the unique index decides.
export async function verifyDomain(workspaceId: number) {
  const row = await rowOf(workspaceId);
  if (!row) throw new HttpError(404, 'No identity provider is set up');
  if (!row.domainVerified) {
    const domain = row.pendingDomain;
    if (!domain || !row.domainToken || !(await proofIsPublished(domain, row.domainToken))) {
      throw new HttpError(400, 'The DNS record was not found yet. It can take a while to appear.');
    }
    try {
      await db
        .update(ssoProvider)
        .set({ domain, pendingDomain: null, domainVerified: true })
        .where(and(eq(ssoProvider.workspaceId, workspaceId), ne(ssoProvider.domainVerified, true)));
    } catch (error) {
      if (pgErrorCode(error) === '23505') {
        throw new HttpError(409, 'Another workspace has already verified that domain');
      }
      throw error;
    }
  }
  return getSso(workspaceId);
}
