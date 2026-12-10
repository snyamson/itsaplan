import { sso } from '@better-auth/sso';
import { ssoProvider } from '@repo/db/schema/pro';
import { resolveSsoUser } from './resolve';

// The plugin's own registration, listing and domain paths act for whoever is signed in,
// so the owner's routes in ./index.ts do that work instead and these answer 404. Sign-in,
// the callbacks, the metadata and logout stay.
export const SSO_CLOSED_PATHS = [
  '/sso/register',
  '/sso/providers',
  '/sso/get-provider',
  '/sso/update-provider',
  '/sso/delete-provider',
  '/sso/request-domain-verification',
  '/sso/verify-domain',
];

export const ssoPlugin = sso({
  domainVerification: { enabled: true },
  resolveUser: resolveSsoUser,
  disableImplicitSignUp: true,
  providersLimit: 0,
  saml: { requireTimestamps: true, allowIdpInitiated: false },
});

export const ssoSchema = { ssoProvider };
