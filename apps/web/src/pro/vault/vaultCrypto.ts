/*
 * Vault cryptography.
 *
 * Key hierarchy
 *   master password ──Argon2id──▶ password KEK ─┐
 *                                                ├─ AES-256-GCM wraps ─▶ data key (random, 256-bit)
 *   recovery code   ──Argon2id──▶ recovery KEK ─┘
 *   data key ── AES-256-GCM ──▶ item list (one blob, so the entry count and titles never leak)
 *
 * The data key is generated once. Changing the master password re-wraps it;
 * the items are not re-encrypted. Everything that leaves this module as
 * storage is ciphertext, so a `VaultFile` is safe to send to the server.
 */
import { argon2id } from 'hash-wasm';

export const FORMAT_VERSION = 1;

/** Bytes backed by a plain ArrayBuffer — what WebCrypto accepts. */
export type Bytes = Uint8Array<ArrayBuffer>;

export interface KdfParams {
  alg: 'argon2id';
  /** memory in KiB */
  m: number;
  /** iterations */
  t: number;
  /** parallelism */
  p: number;
  salt: string;
}

export interface Sealed {
  iv: string;
  ct: string;
}

export interface WrappedKey extends Sealed {
  kdf: KdfParams;
}

export interface VaultFile {
  v: typeof FORMAT_VERSION;
  createdAt: number;
  updatedAt: number;
  keys: {
    password: WrappedKey;
    recovery: WrappedKey;
  };
  items: Sealed;
}

/* 64 MiB, 3 passes. OWASP's floor for Argon2id is 19 MiB / 2 passes; this sits
   well above it and still unlocks in under a second on a mid-range phone. */
export const DEFAULT_KDF: Omit<KdfParams, 'salt'> = { alg: 'argon2id', m: 65536, t: 3, p: 1 };

const AAD_KEY = 'snyamson-vault/v1/data-key';
const AAD_ITEMS = 'snyamson-vault/v1/items';

const enc = new TextEncoder();
const dec = new TextDecoder();

export class WrongSecretError extends Error {
  constructor() {
    super("That password doesn't open this vault.");
    this.name = 'WrongSecretError';
  }
}

export class CorruptVaultError extends Error {
  constructor(detail: string) {
    super(`The vault file could not be read: ${detail}`);
    this.name = 'CorruptVaultError';
  }
}

export const toB64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i++) {
    s += String.fromCharCode(bytes[i]);
  }
  return btoa(s);
};

export const fromB64 = (b64: string): Bytes => {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    out[i] = s.charCodeAt(i);
  }
  return out;
};

export const randomBytes = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

const subtle = (): SubtleCrypto => {
  if (!globalThis.crypto?.subtle) {
    // Only happens over plain HTTP on a non-localhost host.
    throw new Error("The vault needs a secure (HTTPS) connection to use the browser's encryption.");
  }
  return globalThis.crypto.subtle;
};

export async function deriveKek(secret: string, kdf: KdfParams): Promise<CryptoKey> {
  const raw = await argon2id({
    password: secret.normalize('NFKC'),
    salt: fromB64(kdf.salt),
    iterations: kdf.t,
    memorySize: kdf.m,
    parallelism: kdf.p,
    hashLength: 32,
    outputType: 'binary',
  });
  try {
    return await subtle().importKey('raw', raw as Bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } finally {
    raw.fill(0);
  }
}

async function seal(key: CryptoKey, plain: Bytes, aad: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(
    await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, plain),
  );
  return { iv: toB64(iv), ct: toB64(ct) };
}

async function open(key: CryptoKey, sealed: Sealed, aad: string): Promise<Bytes> {
  try {
    return new Uint8Array(
      await subtle().decrypt(
        { name: 'AES-GCM', iv: fromB64(sealed.iv), additionalData: enc.encode(aad) },
        key,
        fromB64(sealed.ct),
      ),
    );
  } catch {
    // GCM gives one answer for "wrong key" and "tampered data" — both mean
    // the caller cannot have the plaintext.
    throw new WrongSecretError();
  }
}

const newKdf = (): KdfParams => ({ ...DEFAULT_KDF, salt: toB64(randomBytes(16)) });

async function wrapDataKey(secret: string, dataKey: Bytes): Promise<WrappedKey> {
  const kdf = newKdf();
  const kek = await deriveKek(secret, kdf);
  return { kdf, ...(await seal(kek, dataKey, AAD_KEY)) };
}

async function unwrapDataKey(secret: string, wrapped: WrappedKey): Promise<Bytes> {
  const kek = await deriveKek(secret, wrapped.kdf);
  const raw = await open(kek, wrapped, AAD_KEY);
  if (raw.length !== 32) {
    throw new CorruptVaultError('data key has the wrong length');
  }
  return raw;
}

const importDataKey = (raw: Bytes): Promise<CryptoKey> =>
  subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

/* ---------------------------------------------------------------- *
 * Recovery code: 25 random bytes shown as 8 groups of 5 base32 characters.
 * Crockford's alphabet — no I, L, O or U — so it can be read aloud or
 * copied from paper without ambiguity.
 * ---------------------------------------------------------------- */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateRecoveryCode(): string {
  const bytes = randomBytes(25);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out.match(/.{5}/g)!.join('-');
}

export function normaliseRecoveryCode(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
  return cleaned.match(/.{1,5}/g)?.join('-') ?? '';
}

/* ---------------------------------------------------------------- *
 * Public API
 * ---------------------------------------------------------------- */

export interface Unlocked {
  key: CryptoKey;
  file: VaultFile;
}

export async function createVault<T>(
  password: string,
  items: T,
): Promise<{ unlocked: Unlocked; recoveryCode: string }> {
  const dataKey = randomBytes(32);
  const recoveryCode = generateRecoveryCode();
  try {
    const [pw, rc, key] = await Promise.all([
      wrapDataKey(password, dataKey),
      wrapDataKey(normaliseRecoveryCode(recoveryCode), dataKey),
      importDataKey(dataKey),
    ]);
    const now = Date.now();
    const file: VaultFile = {
      v: FORMAT_VERSION,
      createdAt: now,
      updatedAt: now,
      keys: { password: pw, recovery: rc },
      items: await seal(key, enc.encode(JSON.stringify(items)), AAD_ITEMS),
    };
    return { unlocked: { key, file }, recoveryCode };
  } finally {
    dataKey.fill(0);
  }
}

export function assertVaultFile(value: unknown): asserts value is VaultFile {
  const f = value as VaultFile;
  if (!f || typeof f !== 'object') {
    throw new CorruptVaultError('not an object');
  }
  if (f.v !== FORMAT_VERSION) {
    throw new CorruptVaultError(`unsupported format version ${String(f.v)}`);
  }
  for (const k of [f.keys?.password, f.keys?.recovery]) {
    if (!k?.iv || !k?.ct || k.kdf?.alg !== 'argon2id' || !k.kdf.salt) {
      throw new CorruptVaultError('key block is incomplete');
    }
  }
  if (!f.items?.iv || !f.items?.ct) {
    throw new CorruptVaultError('item block is incomplete');
  }
}

export async function unlockWithPassword(file: VaultFile, password: string): Promise<Unlocked> {
  assertVaultFile(file);
  const raw = await unwrapDataKey(password, file.keys.password);
  try {
    return { key: await importDataKey(raw), file };
  } finally {
    raw.fill(0);
  }
}

/** Opens the vault with the recovery code and sets a new master password in the same step. */
export async function recoverWithCode(
  file: VaultFile,
  code: string,
  newPassword: string,
): Promise<Unlocked> {
  assertVaultFile(file);
  const raw = await unwrapDataKey(normaliseRecoveryCode(code), file.keys.recovery);
  try {
    const next: VaultFile = {
      ...file,
      updatedAt: Date.now(),
      keys: { ...file.keys, password: await wrapDataKey(newPassword, raw) },
    };
    return { key: await importDataKey(raw), file: next };
  } finally {
    raw.fill(0);
  }
}

export async function changePassword(
  file: VaultFile,
  current: string,
  next: string,
): Promise<VaultFile> {
  const raw = await unwrapDataKey(current, file.keys.password);
  try {
    return {
      ...file,
      updatedAt: Date.now(),
      keys: { ...file.keys, password: await wrapDataKey(next, raw) },
    };
  } finally {
    raw.fill(0);
  }
}

/** Issues a new recovery code; the old one stops working. Requires the master password. */
export async function rotateRecoveryCode(
  file: VaultFile,
  password: string,
): Promise<{ file: VaultFile; recoveryCode: string }> {
  const raw = await unwrapDataKey(password, file.keys.password);
  const recoveryCode = generateRecoveryCode();
  try {
    return {
      recoveryCode,
      file: {
        ...file,
        updatedAt: Date.now(),
        keys: {
          ...file.keys,
          recovery: await wrapDataKey(normaliseRecoveryCode(recoveryCode), raw),
        },
      },
    };
  } finally {
    raw.fill(0);
  }
}

export async function readItems<T>(unlocked: Unlocked): Promise<T> {
  const plain = await open(unlocked.key, unlocked.file.items, AAD_ITEMS);
  try {
    return JSON.parse(dec.decode(plain)) as T;
  } finally {
    plain.fill(0);
  }
}

export async function writeItems<T>(unlocked: Unlocked, items: T): Promise<VaultFile> {
  const plain = enc.encode(JSON.stringify(items));
  try {
    const file: VaultFile = {
      ...unlocked.file,
      updatedAt: Date.now(),
      items: await seal(unlocked.key, plain, AAD_ITEMS),
    };
    unlocked.file = file;
    return file;
  } finally {
    plain.fill(0);
  }
}
