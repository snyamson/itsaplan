import { beforeEach, describe, expect, it } from 'bun:test';
import { auth } from '@repo/auth';
import { db } from '@repo/db';
import { userVaultHistory } from '@repo/db/schema/pro';
import { api as anonymous, apiKeyApi, authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

const wrapped = {
  iv: 'aXZpdml2aXZpdg==',
  ct: 'a2V5Y2lwaGVydGV4dA==',
  kdf: { alg: 'argon2id' as const, m: 65536, t: 3, p: 1, salt: 'c2FsdHNhbHRzYWx0c2FsdA==' },
};
const file = (ct = 'aXRlbXM=') => ({
  v: 1 as const,
  createdAt: 1,
  updatedAt: 2,
  keys: { password: wrapped, recovery: wrapped },
  items: { iv: 'aXZpdml2aXZpdg==', ct },
});

async function signedIn() {
  const user = await signUpTestUser();
  return { user, api: authedApi(user.cookie) };
}

describe('personal vault', () => {
  beforeEach(resetDb);

  it('starts empty, stores the sealed file and reads it back', async () => {
    const { api } = await signedIn();
    expect((await api.vault.get()).data).toEqual({ version: 0, file: null });

    const saved = await api.vault.put({ version: 0, file: file() });
    expect(saved.data).toEqual({ version: 1 });
    expect((await api.vault.get()).data).toEqual({ version: 1, file: file() });
  });

  it('refuses a save made from an older version', async () => {
    const { api } = await signedIn();
    await api.vault.put({ version: 0, file: file() });
    await api.vault.put({ version: 1, file: file('bmV3ZXI=') });

    expect((await api.vault.put({ version: 1, file: file('c3RhbGU=') })).status).toBe(409);
    expect((await api.vault.put({ version: 0, file: file('c3RhbGU=') })).status).toBe(409);
    expect((await api.vault.get()).data!.file!.items.ct).toBe('bmV3ZXI=');
  });

  it("never shows one person's vault to another, the instance owner included", async () => {
    const owner = await signedIn();
    const other = await signedIn();
    await other.api.vault.put({ version: 0, file: file() });

    expect((await owner.api.vault.get()).data).toEqual({ version: 0, file: null });
  });

  it('refuses a file of the wrong shape or size', async () => {
    const { api } = await signedIn();
    const put = (value: unknown) =>
      api.vault.put({ version: 0, file: value as ReturnType<typeof file> });

    expect((await put({ ...file(), v: 2 })).status).toBe(400);
    expect(
      (await put({ ...file(), keys: { password: wrapped, recovery: { iv: 'a', ct: 'b' } } }))
        .status,
    ).toBe(400);
    expect((await put(file('x'.repeat(2_000_001)))).status).toBe(400);
  });

  it('never stores a field that is not part of the sealed file', async () => {
    const { api } = await signedIn();
    await api.vault.put({
      version: 0,
      file: { ...file(), plaintext: 'oops' } as ReturnType<typeof file>,
    });

    expect(JSON.stringify((await api.vault.get()).data)).not.toContain('oops');
  });

  it('keeps the copies a save replaces, for the owner of the vault only', async () => {
    const { api } = await signedIn();
    await api.vault.put({ version: 0, file: file('b25l') });
    await api.vault.put({ version: 1, file: file('dHdv') });

    expect((await api.vault.history.get()).data!.map((copy) => copy.version)).toEqual([1]);
    expect((await api.vault.history({ version: 1 }).get()).data!.file.items.ct).toBe('b25l');
    const other = await signedIn();
    expect((await other.api.vault.history.get()).data).toEqual([]);
    expect((await other.api.vault.history({ version: 1 }).get()).status).toBe(404);
  });

  it('cannot be emptied of good copies by saving many times', async () => {
    const { user, api } = await signedIn();
    for (let version = 0; version < 16; version += 1) {
      await api.vault.put({ version, file: file() });
    }
    // The newest ten, and the first of the day they were all saved on.
    const today = (await api.vault.history.get()).data!.map((copy) => copy.version);
    expect(today).toEqual([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 1]);

    // A copy from an earlier day stays; one older than a month goes.
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
    await db.insert(userVaultHistory).values([
      { userId: user.userId, version: -2, file: file(), savedAt: daysAgo(45) },
      { userId: user.userId, version: -1, file: file(), savedAt: daysAgo(5) },
    ]);
    await api.vault.put({ version: 16, file: file() });

    const kept = (await api.vault.history.get()).data!.map((copy) => copy.version);
    expect(kept).toContain(-1);
    expect(kept).not.toContain(-2);
  });

  it('is open to a signed-in browser only, never to an API key', async () => {
    expect((await anonymous.vault.get()).status).toBe(401);
    const { user, api } = await signedIn();
    const created = await auth.api.createApiKey({ body: { userId: user.userId, name: 'ci' } });
    const withKey = apiKeyApi(created.key);
    // The key is a good one, so only the vault itself refuses it.
    expect((await withKey.me.get()).status).toBe(200);

    expect((await withKey.vault.get()).status).toBe(403);
    expect((await withKey.vault.put({ version: 0, file: file() })).status).toBe(403);
    expect((await withKey.vault.history.get()).status).toBe(403);
    expect((await withKey.vault.history({ version: 1 }).get()).status).toBe(403);
    expect((await api.vault.get()).data).toEqual({ version: 0, file: null });
  });
});
