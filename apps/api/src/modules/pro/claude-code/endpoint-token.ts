import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, readSecret, writeSecret } from '@repo/db';
import { appSecret } from '@repo/db/schema';
import { HttpError } from '#shared/lib';

// The tokens other apps send to the OpenAI-style endpoint, named by what uses them. Each is
// shown once; only its hash is stored, so a lost token is replaced, not read back.
const KEY = 'claude-code.endpoint';
const PREFIX = 'cce_';
const MAX_TOKENS = 20;

export type Expiry = '1m' | '3m' | '6m' | '1y' | 'never';
const MONTHS: Record<Exclude<Expiry, 'never'>, number> = { '1m': 1, '3m': 3, '6m': 6, '1y': 12 };

interface Stored {
  id: string;
  name: string;
  hash: string;
  createdAt: string;
  expiresAt: string | null;
}

export type EndpointToken = Omit<Stored, 'hash'>;

const hashOf = (token: string) => createHash('sha256').update(token).digest();

// The single token of the first version has no id, name or expiry.
async function load(): Promise<Stored[]> {
  const value = await readSecret<{ tokens?: Stored[]; hash?: string }>(KEY);
  if (value?.tokens) return value.tokens;
  if (!value?.hash) return [];
  const [row] = await db
    .select({ redacted: appSecret.redacted })
    .from(appSecret)
    .where(eq(appSecret.key, KEY));
  const createdAt = (row?.redacted as { createdAt?: string } | undefined)?.createdAt;
  return [
    {
      id: 'first',
      name: 'Token',
      hash: value.hash,
      createdAt: createdAt ?? new Date(0).toISOString(),
      expiresAt: null,
    },
  ];
}

async function save(tokens: Stored[]): Promise<void> {
  if (tokens.length === 0) {
    await db.delete(appSecret).where(eq(appSecret.key, KEY));
    return;
  }
  const listed = tokens.map(({ hash: _hash, ...rest }) => rest);
  await writeSecret(KEY, { tokens }, { tokens: listed });
}

export async function listEndpointTokens(): Promise<EndpointToken[]> {
  return (await load()).map(({ hash: _hash, ...rest }) => rest);
}

export async function createEndpointToken(
  name: string,
  expiry: Expiry,
): Promise<{ id: string; token: string }> {
  const tokens = await load();
  if (tokens.length >= MAX_TOKENS) {
    throw new HttpError(409, `There are already ${MAX_TOKENS} tokens. Revoke one first.`);
  }
  const token = PREFIX + randomBytes(32).toString('base64url');
  const expiresAt = new Date();
  if (expiry !== 'never') expiresAt.setMonth(expiresAt.getMonth() + MONTHS[expiry]);
  const id = randomBytes(6).toString('hex');
  await save([
    ...tokens,
    {
      id,
      name,
      hash: hashOf(token).toString('hex'),
      createdAt: new Date().toISOString(),
      expiresAt: expiry === 'never' ? null : expiresAt.toISOString(),
    },
  ]);
  return { id, token };
}

export async function revokeEndpointToken(id: string): Promise<boolean> {
  const tokens = await load();
  const kept = tokens.filter((one) => one.id !== id);
  if (kept.length === tokens.length) return false;
  await save(kept);
  return true;
}

export async function verifyEndpointToken(token: string): Promise<boolean> {
  if (!token.startsWith(PREFIX)) return false;
  const given = hashOf(token);
  const now = Date.now();
  let found = false;
  for (const one of await load()) {
    const expected = Buffer.from(one.hash, 'hex');
    const same = expected.length === given.length && timingSafeEqual(expected, given);
    if (same && (!one.expiresAt || Date.parse(one.expiresAt) > now)) found = true;
  }
  return found;
}
