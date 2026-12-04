/* The decrypted vault contents. Nothing in this file is ever written to disk
   directly — the whole list is sealed by crypto.writeItems(). */

export type ItemKind = 'login' | 'note';

export interface PasswordHistoryEntry {
  value: string;
  changedAt: number;
}

export interface VaultItem {
  id: string;
  kind: ItemKind;
  title: string;
  username: string;
  password: string;
  urls: string[];
  notes: string;
  /** otpauth:// URI or bare base32 secret */
  totp: string;
  tags: string[];
  favourite: boolean;
  createdAt: number;
  updatedAt: number;
  /** Tombstone. Deleted items are kept (without secrets) so a delete on one device wins the merge on another. */
  deleted?: boolean;
  history?: PasswordHistoryEntry[];
}

export interface VaultContents {
  items: VaultItem[];
}

export const EMPTY_CONTENTS: VaultContents = { items: [] };

const HISTORY_LIMIT = 10;
/* Tombstones only need to outlive the longest time a device could stay
   offline with unsynced edits; a year is generous. */
const TOMBSTONE_TTL = 365 * 24 * 60 * 60 * 1000;

export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export function newItem(partial: Partial<VaultItem> = {}): VaultItem {
  const now = Date.now();
  return {
    id: newId(),
    kind: 'login',
    title: '',
    username: '',
    password: '',
    urls: [],
    notes: '',
    totp: '',
    tags: [],
    favourite: false,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

/** Applies an edit, keeping the previous password in history when it changes. */
export function updateItem(prev: VaultItem, patch: Partial<VaultItem>): VaultItem {
  const next: VaultItem = {
    ...prev,
    ...patch,
    id: prev.id,
    createdAt: prev.createdAt,
    updatedAt: Date.now(),
  };
  if (patch.password !== undefined && prev.password && patch.password !== prev.password) {
    next.history = [{ value: prev.password, changedAt: Date.now() }, ...(prev.history ?? [])].slice(
      0,
      HISTORY_LIMIT,
    );
  }
  return next;
}

export function tombstone(item: VaultItem): VaultItem {
  return {
    ...newItem({ id: item.id, createdAt: item.createdAt }),
    title: '',
    deleted: true,
    updatedAt: Date.now(),
  };
}

/**
 * Two-way merge by id, newest edit wins. Used when the file on disk changed
 * between our read and our write (another device saved in the meantime),
 * so neither device's additions are lost.
 */
export function mergeContents(a: VaultContents, b: VaultContents, now = Date.now()): VaultContents {
  const byId = new Map<string, VaultItem>();
  for (const item of [...a.items, ...b.items]) {
    const seen = byId.get(item.id);
    if (!seen || item.updatedAt > seen.updatedAt) {
      byId.set(item.id, item);
    }
  }
  const items = [...byId.values()].filter((i) => !(i.deleted && now - i.updatedAt > TOMBSTONE_TTL));
  return { items };
}

export const visibleItems = (c: VaultContents): VaultItem[] => c.items.filter((i) => !i.deleted);

export type Filter = 'all' | 'favourites' | 'logins' | 'notes' | 'totp';

export function searchItems(
  items: VaultItem[],
  query: string,
  filter: Filter = 'all',
): VaultItem[] {
  const q = query.trim().toLowerCase();
  return items
    .filter((i) => {
      switch (filter) {
        case 'favourites':
          return i.favourite;
        case 'logins':
          return i.kind === 'login';
        case 'notes':
          return i.kind === 'note';
        case 'totp':
          return Boolean(i.totp);
        default:
          return true;
      }
    })
    .filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.username.toLowerCase().includes(q) ||
        i.urls.some((u) => u.toLowerCase().includes(q)) ||
        i.tags.some((t) => t.toLowerCase().includes(q)),
    )
    .sort(
      (x, y) =>
        Number(y.favourite) - Number(x.favourite) ||
        x.title.localeCompare(y.title, undefined, { sensitivity: 'base' }),
    );
}

export function hostOf(url: string): string {
  try {
    return new URL(url.includes('://') ? url : `https://${url}`).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
