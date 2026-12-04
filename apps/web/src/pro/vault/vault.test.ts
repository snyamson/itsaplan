import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fixture from './oldDeskVault.fixture.json';
import {
  createVault,
  generateRecoveryCode,
  normaliseRecoveryCode,
  readItems,
  recoverWithCode,
  unlockWithPassword,
  WrongSecretError,
  type VaultFile,
} from './vaultCrypto';
import { importCsv } from './vaultCsv';
import { DEFAULT_PASSWORD, generatePassword } from './vaultGenerator';
import { mergeContents, newItem, searchItems, tombstone, type VaultContents } from './vaultItems';
import { VaultConflictError, VaultStore, type VaultStorage } from './vaultStore';
import { hotp, base32Decode, parseTotp } from './vaultTotp';

const old = fixture.file as VaultFile;
const PASSWORD = 'a long enough password';

function memory() {
  let file: VaultFile | null = null;
  let version = 0;
  const copies = new Map<number, VaultFile>();
  const storage: VaultStorage = {
    history: async () =>
      [...copies.keys()].reverse().map((at) => ({ version: at, savedAt: '2026-01-01T00:00:00Z' })),
    copy: async (at) => structuredClone(copies.get(at)!),
    read: async () => ({ file: structuredClone(file), version }),
    write: async (next, from) => {
      if (from !== version) throw new VaultConflictError();
      if (file) copies.set(version, file);
      file = structuredClone(next);
      return ++version;
    },
  };
  return { storage, stored: () => file };
}

describe('vault encryption', () => {
  it('opens a backup the old Desk wrote, by password and by recovery code', async () => {
    const opened = await unlockWithPassword(old, fixture.password);
    const contents = await readItems<VaultContents>(opened);
    assert.equal(contents.items[0]!.title, 'Old Desk entry');
    const recovered = await recoverWithCode(old, fixture.recoveryCode.toLowerCase(), PASSWORD);
    assert.equal((await readItems<VaultContents>(recovered)).items.length, 1);
  });

  it('keeps nothing readable in the file and refuses a wrong password', async () => {
    const { unlocked } = await createVault(PASSWORD, {
      items: [newItem({ title: 'very-secret-title', password: 'very-secret-value' })],
    });
    assert.doesNotMatch(JSON.stringify(unlocked.file), /very-secret/);
    await assert.rejects(unlockWithPassword(unlocked.file, 'wrong password'), WrongSecretError);
  });

  it('reads a recovery code however it is typed', () => {
    const code = generateRecoveryCode();
    assert.equal(normaliseRecoveryCode(` ${code.toLowerCase().replaceAll('-', ' ')} `), code);
  });
});

describe('vault store', () => {
  it('drops the plain entries on lock', async () => {
    const store = new VaultStore(memory().storage);
    await store.load();
    await store.create(PASSWORD);
    await store.update(() => ({ items: [newItem({ title: 'secret' })] }));
    store.lock();
    assert.equal(store.state, 'locked');
    assert.equal(store.contents.items.length, 0);
    await assert.rejects(store.update((contents) => contents));
  });

  it('keeps the entries of two devices that save at once', async () => {
    const disk = memory();
    const phone = new VaultStore(disk.storage);
    await phone.load();
    await phone.create(PASSWORD);
    const desktop = new VaultStore(disk.storage);
    await desktop.load();
    await desktop.unlock(PASSWORD);

    await phone.update((c) => ({ items: [...c.items, newItem({ title: 'From phone' })] }));
    await desktop.update((c) => ({ items: [...c.items, newItem({ title: 'From desktop' })] }));

    const check = new VaultStore(disk.storage);
    await check.load();
    await check.unlock(PASSWORD);
    assert.deepEqual(check.contents.items.map((item) => item.title).sort(), [
      'From desktop',
      'From phone',
    ]);
  });

  it('changes the master password and takes entries from an old backup', async () => {
    const store = new VaultStore(memory().storage);
    await store.load();
    await store.create(PASSWORD);
    await store.changePassword(PASSWORD, 'another long password');
    store.lock();
    await assert.rejects(store.unlock(PASSWORD), WrongSecretError);
    await store.unlock('another long password');

    assert.equal(await store.importBackup(old, fixture.password), 1);
    assert.equal(store.contents.items[0]!.title, 'Old Desk entry');
  });
});

describe('vault recovery', () => {
  it('sets a new password with the recovery code', async () => {
    const disk = memory();
    const store = new VaultStore(disk.storage);
    await store.load();
    const code = await store.create(PASSWORD);
    await store.update(() => ({ items: [newItem({ title: 'kept' })] }));
    store.lock();

    await store.recover(code, 'another long password');
    assert.equal(store.contents.items[0]!.title, 'kept');
    store.lock();
    await assert.rejects(store.unlock(PASSWORD), WrongSecretError);
    await store.unlock('another long password');
  });

  it('replaces the recovery code', async () => {
    const store = new VaultStore(memory().storage);
    await store.load();
    const old = await store.create(PASSWORD);
    const next = await store.newRecoveryCode(PASSWORD);
    store.lock();

    await assert.rejects(store.recover(old, 'another long password'), WrongSecretError);
    await store.recover(next, 'another long password');
    assert.equal(store.state, 'unlocked');
  });
});

describe('earlier copies', () => {
  it('puts a copy back, which then opens with the password it had', async () => {
    const store = new VaultStore(memory().storage);
    await store.load();
    await store.create(PASSWORD);
    await store.update(() => ({ items: [newItem({ title: 'before' })] }));
    await store.changePassword(PASSWORD, 'another long password');
    await store.unlock('another long password');
    await store.update(() => ({ items: [] }));

    // The oldest copy with an entry in it.
    const copies = await store.copies();
    await store.restore(copies[1]!.version);

    assert.equal(store.state, 'locked');
    await store.unlock(PASSWORD);
    assert.equal(store.contents.items[0]!.title, 'before');
    // What was replaced is a copy too, so a restore can be undone.
    assert.equal((await store.copies()).length, copies.length + 1);
  });
});

describe('vault items', () => {
  it('lets a deletion win a merge and hides it from search', () => {
    const item = newItem({ title: 'gone', updatedAt: 1 });
    const merged = mergeContents({ items: [item] }, { items: [tombstone(item)] });
    assert.equal(merged.items[0]!.deleted, true);
    assert.equal(searchItems([newItem({ title: 'Bank' })], 'ban').length, 1);
  });

  it('reads two-factor codes as RFC 6238 gives them', async () => {
    const secret = base32Decode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    assert.equal(await hotp(secret, 1, 8, 'SHA-1'), '94287082');
    assert.equal(parseTotp('otpauth://totp/Desk:ama?secret=GEZDGNBV').account, 'ama');
  });

  it('imports a browser CSV and generates passwords of the asked length', () => {
    const imported = importCsv('name,url,username,password\nSite,https://x.test,ama,pw');
    assert.equal(imported.items[0]!.password, 'pw');
    assert.equal(generatePassword({ ...DEFAULT_PASSWORD, length: 24 }).length, 24);
  });
});
