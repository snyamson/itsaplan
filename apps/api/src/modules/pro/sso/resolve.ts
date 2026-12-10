import { eq, sql } from 'drizzle-orm';
import type { SSOUserResolution, SSOUserResolutionInput } from '@better-auth/sso';
import { db, user } from '@repo/db';
import { ssoProvider } from '@repo/db/schema/pro';

const reject = (code: string, message: string): SSOUserResolution => ({
  action: 'reject',
  code,
  message,
});

// Who a verified identity may sign in as: an account that already exists and has its
// address confirmed, at the domain the workspace proved. A provider names any address it
// likes, so the proven domain is what bounds it; this never creates an account, which
// leaves the instance's registration rules to the invite and sign-up routes.
export async function resolveSsoUser(input: SSOUserResolutionInput): Promise<SSOUserResolution> {
  const [provider] = await db
    .select({ domain: ssoProvider.domain, verified: ssoProvider.domainVerified })
    .from(ssoProvider)
    .where(eq(ssoProvider.providerId, input.providerId));
  if (!provider?.verified) return reject('SSO_DOMAIN_UNVERIFIED', 'The domain is not verified');

  const email = input.providerUser.email.trim().toLowerCase();
  if (email.slice(email.lastIndexOf('@') + 1) !== provider.domain) {
    return reject('SSO_DOMAIN_MISMATCH', 'The address is not at the workspace domain');
  }
  const [account] = await db
    .select({ id: user.id, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(sql`lower(${user.email})`, email));
  if (!account) return reject('SSO_NO_ACCOUNT', 'There is no account for this address yet');
  // An account made with this address but never confirmed may belong to someone else.
  if (!account.emailVerified) {
    return reject('SSO_EMAIL_UNCONFIRMED', 'Confirm the address of the account first');
  }
  return { action: 'link', userId: account.id, profile: 'preserve' };
}
