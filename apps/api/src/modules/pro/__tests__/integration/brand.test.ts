import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { instanceName, setInstanceBrand, trustedOrigins } from '@repo/auth';
import { api, authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { instanceBrandProvider } from '../../brand/service';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';
const logo = (content: BlobPart = PNG) => new File([content], 'logo.png', { type: 'image/png' });

async function setup() {
  const owner = await signUpTestUser({ name: 'Root' });
  const other = await signUpTestUser({ name: 'Other' });
  return { asGod: authedApi(owner.cookie), asOther: authedApi(other.cookie) };
}

const logoId = (url: string) => url.split('/')[2]!;

describe('instance brand', () => {
  beforeEach(resetDb);
  afterEach(() => setInstanceBrand());

  it('is empty until the owner sets it, and readable without a session', async () => {
    const { asGod } = await setup();
    expect((await api.brand.get()).data).toEqual({ name: null, logoUrl: null });

    expect((await asGod.god.brand.put({ name: '  Acme  ' })).data).toEqual({
      name: 'Acme',
      logoUrl: null,
    });
    expect((await api.brand.get()).data?.name).toBe('Acme');

    await asGod.god.brand.put({ name: '' });
    expect((await api.brand.get()).data?.name).toBeNull();
  });

  it('stores a logo, serves it without a session, and drops the one it replaces', async () => {
    const { asGod } = await setup();
    const first = (await asGod.god.brand.logo.post({ file: logo() })).data!.logoUrl!;
    expect(first).toMatch(/^\/brand-logos\/[0-9a-f-]{36}\/raw$/);
    expect((await api['brand-logos']({ id: logoId(first) }).raw.get()).status).toBe(200);

    const second = (await asGod.god.brand.logo.post({ file: logo() })).data!.logoUrl!;
    expect(second).not.toBe(first);
    expect((await api['brand-logos']({ id: logoId(first) }).raw.get()).status).toBe(404);

    expect((await asGod.god.brand.logo.delete()).data).toEqual({ name: null, logoUrl: null });
    expect((await api['brand-logos']({ id: logoId(second) }).raw.get()).status).toBe(404);
  });

  it('refuses anyone but the owner, an SVG, and a name with a line break', async () => {
    const { asGod, asOther } = await setup();
    expect((await asOther.god.brand.put({ name: 'Mine' })).status).toBe(403);
    expect((await asOther.god.brand.logo.post({ file: logo() })).status).toBe(403);
    expect((await asOther.god.brand.logo.delete()).status).toBe(403);
    expect((await asGod.god.brand.logo.post({ file: logo(SVG) })).status).toBe(400);
    expect((await asGod.god.brand.put({ name: 'a\r\nBcc: x@y.test' })).status).toBe(400);
  });

  it('names the instance in what it writes once installed', async () => {
    const { asGod } = await setup();
    setInstanceBrand(instanceBrandProvider);
    expect(await instanceName()).toBe('Snyamson Workspace');

    await asGod.god.brand.put({ name: 'Acme' });
    expect(await instanceName()).toBe('Acme');

    const url = (await asGod.god.brand.logo.post({ file: logo() })).data!.logoUrl!;
    expect((await instanceBrandProvider()).logoUrl).toBe(`${trustedOrigins[0]}/media${url}`);
  });
});
