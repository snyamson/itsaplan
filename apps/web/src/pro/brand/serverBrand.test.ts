import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import serverBrand from './serverBrand';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const answer = (reply: () => Promise<Response>) => {
  globalThis.fetch = reply as unknown as typeof fetch;
};

it("gives the instance's name and its logo on the web origin", async () => {
  answer(async () => Response.json({ name: 'Acme', logoUrl: '/brand-logos/abc/raw' }));
  assert.deepEqual(await serverBrand(), { name: 'Acme', icon: '/media/brand-logos/abc/raw' });
});

it("gives the product's when nothing is set or the api does not answer", async () => {
  const product = { name: 'Snyamson Workspace', icon: null };
  answer(async () => Response.json({ name: null, logoUrl: null }));
  assert.deepEqual(await serverBrand(), product);
  answer(async () => {
    throw new Error('unreachable');
  });
  assert.deepEqual(await serverBrand(), product);
});
