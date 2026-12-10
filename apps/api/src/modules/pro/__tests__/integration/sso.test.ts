import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import dns from 'node:dns/promises';
import { eq } from 'drizzle-orm';
import { db, user } from '@repo/db';
import { ssoProvider } from '@repo/db/schema/pro';
import { app, authedApi, ownWorkspaceId } from '#tests/helpers/app';
import { signUpTestUser, verifyTestEmail } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { resolveSsoUser } from '../../sso/resolve';

const certificate = `-----BEGIN CERTIFICATE-----\n${'MIIC'.repeat(60)}\n-----END CERTIFICATE-----`;
const saml = {
  entityId: 'https://idp.test/entity',
  signInUrl: 'https://idp.test/sso',
  certificate,
};

async function setup() {
  const owner = await signUpTestUser({ name: 'Root' });
  const ownerApi = authedApi(owner.cookie);
  const workspaceId = await ownWorkspaceId(ownerApi);
  return { owner, ownerApi, workspaceId };
}

const sso = (client: ReturnType<typeof authedApi>, workspaceId: number) =>
  client.workspaces({ workspaceId }).sso;

function identity(providerId: string, email: string) {
  return {
    providerId,
    providerUser: { email, emailVerified: true, name: 'Ada' },
  } as Parameters<typeof resolveSsoUser>[0];
}

describe('single sign-on', () => {
  beforeEach(resetDb);
  afterEach(() => spyOn(dns, 'resolveTxt').mockRestore());

  it('is set up by the owner, keeps its secrets out of the answer, and asks for DNS proof', async () => {
    const { ownerApi, workspaceId } = await setup();
    expect((await sso(ownerApi, workspaceId).get()).data?.configured).toBe(false);

    const saved = await sso(ownerApi, workspaceId).put({
      type: 'saml',
      domain: 'Acme.test',
      saml,
    });
    expect(saved.status).toBe(200);
    expect(saved.data).toMatchObject({
      configured: true,
      type: 'saml',
      domain: 'acme.test',
      verified: false,
    });
    expect(saved.data?.proof?.host).toBe('_planner-sso.acme.test');
    expect(saved.data?.acsUrl).toContain(`/sso/saml2/sp/acs/ws-${workspaceId}`);

    const outsider = await signUpTestUser({ team: false });
    expect((await sso(authedApi(outsider.cookie), workspaceId).get()).status).toBe(404);
  });

  it('stores the OIDC client secret encrypted and never returns it', async () => {
    const { ownerApi, workspaceId } = await setup();
    const row = {
      id: 'ws-x',
      workspaceId,
      providerId: 'ws-x',
      issuer: 'https://idp.test',
      userId: 'u',
      domain: 'acme.test',
      oidcConfig: JSON.stringify({
        issuer: 'https://idp.test',
        clientId: 'c',
        clientSecret: 'hunter2',
      }),
    };
    await db.insert(ssoProvider).values(row);
    const read = await sso(ownerApi, workspaceId).get();
    expect(read.data?.oidc).toEqual({ issuer: 'https://idp.test', clientId: 'c', hasSecret: true });
    expect(JSON.stringify(read.data)).not.toContain('hunter2');
    const raw = await db.execute<{ oidc_config: string }>(
      `select oidc_config from sso_provider` as never,
    );
    expect(JSON.stringify(raw)).not.toContain('hunter2');
  });

  it('verifies the domain from DNS, and one workspace holds a verified domain at a time', async () => {
    const first = await setup();
    const second = await signUpTestUser({ name: 'Other' });
    const secondApi = authedApi(second.cookie);
    const secondId = await ownWorkspaceId(secondApi);

    const a = await sso(first.ownerApi, first.workspaceId).put({
      type: 'saml',
      domain: 'acme.test',
      saml,
    });
    const b = await sso(secondApi, secondId).put({ type: 'saml', domain: 'acme.test', saml });

    const lookup = spyOn(dns, 'resolveTxt').mockResolvedValue([]);
    expect((await sso(first.ownerApi, first.workspaceId).verify.post()).status).toBe(400);

    lookup.mockResolvedValue([[a.data!.proof!.value], [b.data!.proof!.value]]);
    const verified = await sso(first.ownerApi, first.workspaceId).verify.post();
    expect(verified.data).toMatchObject({ verified: true, proof: null });

    const taken = await sso(secondApi, secondId).verify.post();
    expect(taken.status).toBe(409);
  });

  it('starts the proof again when the domain changes', async () => {
    const { ownerApi, workspaceId } = await setup();
    const saved = await sso(ownerApi, workspaceId).put({ type: 'saml', domain: 'acme.test', saml });
    spyOn(dns, 'resolveTxt').mockResolvedValue([[saved.data!.proof!.value]]);
    await sso(ownerApi, workspaceId).verify.post();

    const same = await sso(ownerApi, workspaceId).put({
      type: 'saml',
      domain: 'acme.test',
      saml: { ...saml, signInUrl: 'https://idp.test/other' },
    });
    expect(same.data?.verified).toBe(true);
    const moved = await sso(ownerApi, workspaceId).put({
      type: 'saml',
      domain: 'other.test',
      saml,
    });
    expect(moved.data?.verified).toBe(false);
  });

  it('keeps an unproven claim from answering for a domain, whoever claimed it first', async () => {
    const real = await setup();
    const squatter = await signUpTestUser({ name: 'Squatter' });
    const squatterApi = authedApi(squatter.cookie);
    const squatterId = await ownWorkspaceId(squatterApi);
    const signIn = async () =>
      app.handle(
        new Request('http://localhost/api/auth/sign-in/sso', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: 'x@acme.test', callbackURL: 'http://localhost:3000/' }),
        }),
      );

    const saved = await sso(real.ownerApi, real.workspaceId).put({
      type: 'saml',
      domain: 'acme.test',
      saml,
    });
    const claim = await sso(squatterApi, squatterId).put({
      type: 'saml',
      domain: 'acme.test',
      saml,
    });
    spyOn(dns, 'resolveTxt').mockResolvedValue([
      [saved.data!.proof!.value],
      [claim.data!.proof!.value],
    ]);
    await sso(real.ownerApi, real.workspaceId).verify.post();
    expect((await signIn()).status).toBe(200);

    await sso(squatterApi, squatterId).put({ type: 'saml', domain: 'other.test', saml });
    const again = await sso(squatterApi, squatterId).put({
      type: 'saml',
      domain: 'acme.test',
      saml,
    });
    spyOn(dns, 'resolveTxt').mockResolvedValue([[again.data!.proof!.value]]);
    expect((await signIn()).status).toBe(200);
    expect((await sso(squatterApi, squatterId).verify.post()).status).toBe(409);
  });

  it('shuts the plugin paths that act for any signed-in user', async () => {
    const { owner } = await setup();
    for (const path of ['/sso/providers', '/sso/get-provider?providerId=ws-1']) {
      const response = await app.handle(
        new Request(`http://localhost/api/auth${path}`, { headers: { cookie: owner.cookie } }),
      );
      expect(response.status).toBe(404);
    }
    for (const path of ['/sso/register', '/sso/delete-provider', '/sso/verify-domain']) {
      const response = await app.handle(
        new Request(`http://localhost/api/auth${path}`, {
          method: 'POST',
          headers: { cookie: owner.cookie, 'content-type': 'application/json' },
          body: '{}',
        }),
      );
      expect(response.status).toBe(404);
    }
  });

  it('refuses a sign-in at a domain that is not verified', async () => {
    const { ownerApi, workspaceId } = await setup();
    await sso(ownerApi, workspaceId).put({ type: 'saml', domain: 'acme.test', saml });
    const response = await app.handle(
      new Request('http://localhost/api/auth/sign-in/sso', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'ada@acme.test', callbackURL: 'http://localhost:3000/' }),
      }),
    );
    expect(response.status).toBe(404);
  });

  describe('signing in as an account', () => {
    async function verified(domain: string) {
      const { owner, ownerApi, workspaceId } = await setup();
      const saved = await sso(ownerApi, workspaceId).put({ type: 'saml', domain, saml });
      spyOn(dns, 'resolveTxt').mockResolvedValue([[saved.data!.proof!.value]]);
      await sso(ownerApi, workspaceId).verify.post();
      return { owner, ownerApi, workspaceId, providerId: `ws-${workspaceId}` };
    }

    it('links to an existing confirmed account at the proven domain', async () => {
      const { providerId } = await verified('acme.test');
      const ada = await signUpTestUser({ email: 'ada@acme.test', team: false });
      await verifyTestEmail('ada@acme.test');
      expect(await resolveSsoUser(identity(providerId, 'Ada@Acme.test'))).toEqual({
        action: 'link',
        userId: ada.userId,
        profile: 'preserve',
      });
    });

    it('creates no account, and refuses one never confirmed', async () => {
      const { providerId } = await verified('acme.test');
      expect(await resolveSsoUser(identity(providerId, 'new@acme.test'))).toMatchObject({
        action: 'reject',
        code: 'SSO_NO_ACCOUNT',
      });
      await signUpTestUser({ email: 'late@acme.test', team: false });
      await db.update(user).set({ emailVerified: false }).where(eq(user.email, 'late@acme.test'));
      expect(await resolveSsoUser(identity(providerId, 'late@acme.test'))).toMatchObject({
        code: 'SSO_EMAIL_UNCONFIRMED',
      });
    });

    it('refuses an address outside the domain, and a domain the workspace has not proven', async () => {
      const { providerId } = await verified('acme.test');
      await signUpTestUser({ email: 'victim@victim.test', team: false });
      await verifyTestEmail('victim@victim.test');
      expect(await resolveSsoUser(identity(providerId, 'victim@victim.test'))).toMatchObject({
        code: 'SSO_DOMAIN_MISMATCH',
      });
      expect(await resolveSsoUser(identity(providerId, 'x@sub.acme.test'))).toMatchObject({
        code: 'SSO_DOMAIN_MISMATCH',
      });

      const other = await signUpTestUser({ name: 'Mallory' });
      const otherApi = authedApi(other.cookie);
      const otherId = await ownWorkspaceId(otherApi);
      await sso(otherApi, otherId).put({ type: 'saml', domain: 'victim.test', saml });
      expect(await resolveSsoUser(identity(`ws-${otherId}`, 'victim@victim.test'))).toMatchObject({
        code: 'SSO_DOMAIN_UNVERIFIED',
      });
    });
  });
});
