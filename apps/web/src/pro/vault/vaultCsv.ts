/* CSV import from the password managers people usually leave. Parsing is
   RFC 4180 (quoted fields, doubled quotes, newlines inside quotes). */
import { newItem, type VaultItem } from './vaultItems';

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export type CsvSource = 'bitwarden' | '1password' | 'chrome' | 'generic';

const pick = (rec: Record<string, string>, ...keys: string[]): string => {
  for (const k of keys) {
    const v = rec[k];
    if (v !== undefined && v.trim() !== '') {
      return v.trim();
    }
  }
  return '';
};

export function detectSource(header: string[]): CsvSource {
  const h = header.map((x) => x.trim().toLowerCase());
  if (h.includes('login_password') || h.includes('login_uri')) {
    return 'bitwarden';
  }
  if (h.includes('otpauth') || (h.includes('title') && h.includes('archived'))) {
    return '1password';
  }
  if (
    h.length >= 4 &&
    h.includes('name') &&
    h.includes('url') &&
    h.includes('username') &&
    h.includes('password')
  ) {
    return 'chrome';
  }
  return 'generic';
}

export interface ImportResult {
  source: CsvSource;
  items: VaultItem[];
  skipped: number;
}

export function importCsv(text: string): ImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    return { source: 'generic', items: [], skipped: 0 };
  }
  const header = rows[0].map((x) => x.trim().toLowerCase());
  const source = detectSource(rows[0]);
  const items: VaultItem[] = [];
  let skipped = 0;
  for (const cells of rows.slice(1)) {
    const rec: Record<string, string> = {};
    header.forEach((k, i) => (rec[k] = cells[i] ?? ''));
    const title = pick(rec, 'name', 'title', 'account', 'service');
    const url = pick(rec, 'login_uri', 'url', 'website', 'uri');
    const username = pick(rec, 'login_username', 'username', 'login', 'email', 'user');
    const password = pick(rec, 'login_password', 'password', 'pass');
    const notes = pick(rec, 'notes', 'note', 'extra', 'comments');
    const totp = pick(rec, 'login_totp', 'otpauth', 'totp', 'otp');
    if (!title && !url && !username && !password && !notes) {
      skipped++;
      continue;
    }
    const isNote =
      source === 'bitwarden' ? rec.type === 'note' : !password && !username && Boolean(notes);
    const tags = [pick(rec, 'folder', 'grouping', 'group'), ...pick(rec, 'tags').split(/[;,]/)]
      .map((t) => t.trim())
      .filter(Boolean);
    items.push(
      newItem({
        kind: isNote ? 'note' : 'login',
        title: title || url || username,
        username,
        password,
        urls: url ? url.split(/[,\s]+/).filter(Boolean) : [],
        notes,
        totp,
        tags: [...new Set(tags)],
        favourite: ['1', 'true', 'yes'].includes(pick(rec, 'favorite', 'favourite').toLowerCase()),
      }),
    );
  }
  return { source, items, skipped };
}
