/*
 * Vault state: absent → (create) → unlocked ⇄ locked.
 *
 * Plain entries are held only in `contents` while unlocked and are dropped on lock. A save
 * names the version it was made from; when another device saved first, both item lists are
 * merged and the save is made again.
 */
import {
  assertVaultFile,
  changePassword,
  createVault,
  readItems,
  recoverWithCode,
  rotateRecoveryCode,
  unlockWithPassword,
  writeItems,
  type Unlocked,
  type VaultFile,
} from './vaultCrypto';
import { EMPTY_CONTENTS, mergeContents, visibleItems, type VaultContents } from './vaultItems';

export class VaultConflictError extends Error {}

export type VaultCopy = { version: number; savedAt: string };

export interface VaultStorage {
  read(): Promise<{ file: VaultFile | null; version: number }>;
  // Resolves to the new version, or throws VaultConflictError.
  write(file: VaultFile, version: number): Promise<number>;
  // The earlier copies, newest first, and one of them.
  history(): Promise<VaultCopy[]>;
  copy(version: number): Promise<VaultFile>;
}

export type VaultState = 'loading' | 'absent' | 'locked' | 'unlocked';

export class VaultStore {
  state: VaultState = 'loading';
  contents: VaultContents = EMPTY_CONTENTS;
  private unlocked: Unlocked | null = null;
  private file: VaultFile | null = null;
  private version = 0;
  private listeners = new Set<() => void>();
  private revision = 0;
  private saving: Promise<unknown> = Promise.resolve();

  constructor(private storage: VaultStorage) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  // Changes whenever anything a screen shows does.
  snapshot = () => this.revision;

  private set(state: VaultState) {
    this.state = state;
    this.revision += 1;
    this.listeners.forEach((listener) => listener());
  }

  async load(): Promise<void> {
    const { file, version } = await this.storage.read();
    if (file) assertVaultFile(file);
    this.file = file;
    this.version = version;
    this.set(file ? 'locked' : 'absent');
  }

  async create(password: string): Promise<string> {
    if (this.file) throw new Error('A vault already exists.');
    const { unlocked, recoveryCode } = await createVault<VaultContents>(password, EMPTY_CONTENTS);
    this.version = await this.storage.write(unlocked.file, 0);
    this.file = unlocked.file;
    this.unlocked = unlocked;
    this.contents = { items: [] };
    this.set('unlocked');
    return recoveryCode;
  }

  async unlock(password: string): Promise<void> {
    // Another device may have saved since the page loaded.
    await this.load();
    const unlocked = await unlockWithPassword(this.existing(), password);
    this.contents = await readItems<VaultContents>(unlocked);
    this.unlocked = unlocked;
    this.set('unlocked');
  }

  async recover(code: string, newPassword: string): Promise<void> {
    await this.load();
    const unlocked = await recoverWithCode(this.existing(), code, newPassword);
    const contents = await readItems<VaultContents>(unlocked);
    this.version = await this.storage.write(unlocked.file, this.version);
    this.file = unlocked.file;
    this.unlocked = unlocked;
    this.contents = contents;
    this.set('unlocked');
  }

  lock(): void {
    if (this.state !== 'unlocked') return;
    this.unlocked = null;
    this.contents = EMPTY_CONTENTS;
    this.set('locked');
  }

  // Applies a change to the current entries and saves it. Saves run one at a time.
  update(mutate: (contents: VaultContents) => VaultContents): Promise<void> {
    return this.queue(async () => {
      let next = mutate(this.open_().contents);
      for (let attempt = 0; ; attempt += 1) {
        const { unlocked } = this.open_();
        const file = await writeItems(unlocked, next);
        try {
          this.version = await this.storage.write(file, this.version);
          this.file = file;
          this.contents = next;
          this.set('unlocked');
          return;
        } catch (error) {
          if (!(error instanceof VaultConflictError) || attempt >= 2) throw error;
          next = mergeContents(await this.takeTheirs(), next);
        }
      }
    });
  }

  changePassword(current: string, next: string): Promise<void> {
    return this.rekey(async (file) => ({
      file: await changePassword(file, current, next),
      result: undefined,
    }));
  }

  newRecoveryCode(password: string): Promise<string> {
    return this.rekey(async (file) => {
      const rotated = await rotateRecoveryCode(file, password);
      return { file: rotated.file, result: rotated.recoveryCode };
    });
  }

  // Adds the entries of an encrypted backup, the old Desk's included, and says how many.
  async importBackup(backup: unknown, password: string): Promise<number> {
    assertVaultFile(backup);
    const theirs = await readItems<VaultContents>(await unlockWithPassword(backup, password));
    await this.update((mine) => mergeContents(theirs, mine));
    return visibleItems(theirs).length;
  }

  copies(): Promise<VaultCopy[]> {
    return this.storage.history();
  }

  // Puts an earlier copy back as a new save, so what it replaces becomes a copy itself.
  restore(version: number): Promise<void> {
    return this.queue(async () => {
      const copy = await this.storage.copy(version);
      assertVaultFile(copy);
      const stored = await this.storage.read();
      await this.storage.write(copy, stored.version);
      this.lock();
      await this.load();
    });
  }

  // The sealed file, for a backup download. It holds nothing readable.
  encryptedBackup(): VaultFile | null {
    return this.file;
  }

  private existing(): VaultFile {
    if (!this.file) throw new Error('There is no vault yet.');
    return this.file;
  }

  private open_() {
    if (!this.unlocked) throw new Error('The vault is locked.');
    return { unlocked: this.unlocked, contents: this.contents };
  }

  private queue<T>(run: () => Promise<T>): Promise<T> {
    const result = this.saving.then(run, run);
    this.saving = result.catch(() => {});
    return result;
  }

  // The newer stored copy: its key blocks are kept, since a password may have changed.
  private async takeTheirs(): Promise<VaultContents> {
    const { unlocked } = this.open_();
    const stored = await this.storage.read();
    if (!stored.file) throw new Error('There is no vault yet.');
    const contents = await readItems<VaultContents>({ key: unlocked.key, file: stored.file });
    unlocked.file = stored.file;
    this.file = stored.file;
    this.version = stored.version;
    return contents;
  }

  private rekey<T>(change: (file: VaultFile) => Promise<{ file: VaultFile; result: T }>) {
    return this.queue(async () => {
      const stored = await this.storage.read();
      if (!stored.file) throw new Error('There is no vault yet.');
      const { file, result } = await change(stored.file);
      this.version = await this.storage.write(file, stored.version);
      this.file = file;
      if (this.unlocked) this.unlocked.file = file;
      return result;
    });
  }
}
