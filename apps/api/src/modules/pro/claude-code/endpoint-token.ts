import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, readSecret, writeSecret } from '@repo/db';
import { appSecret } from '@repo/db/schema';

// The token other apps send to the OpenAI-style endpoint. One per instance, shown once; only
// its hash is stored, so a lost token is replaced, not read back.
const KEY = 'claude-code.endpoint';
const PREFIX = 'cce_';

const hashOf = (token: string) => createHash('sha256').update(token).digest();

export async function createEndpointToken(): Promise<string> {
  const token = PREFIX + randomBytes(32).toString('base64url');
  await writeSecret(KEY, { hash: hashOf(token).toString('hex') }, { createdAt: new Date() });
  return token;
}

export async function revokeEndpointToken(): Promise<void> {
  await db.delete(appSecret).where(eq(appSecret.key, KEY));
}

export async function endpointTokenCreatedAt(): Promise<string | null> {
  const [row] = await db
    .select({ redacted: appSecret.redacted })
    .from(appSecret)
    .where(eq(appSecret.key, KEY));
  return row ? (row.redacted as { createdAt: string }).createdAt : null;
}

export async function verifyEndpointToken(token: string): Promise<boolean> {
  if (!token.startsWith(PREFIX)) return false;
  const stored = await readSecret<{ hash: string }>(KEY);
  if (!stored) return false;
  const expected = Buffer.from(stored.hash, 'hex');
  const given = hashOf(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
