import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { eq } from 'drizzle-orm';
import { db } from '@repo/db';
import { claudeCodeLogin } from '@repo/db/schema/pro';
import { childEnv, claudeBinary } from './binary';

// The folder the CLI keeps its sign-in in while the api runs. The database holds the copy that
// outlives the process: it is written back here when the folder is empty, and read from here
// whenever the CLI has refreshed the token.
export const CONFIG_DIR = join(tmpdir(), 'itsaplan-claude-code');
// The only file kept. The CLI's .claude.json is a cache it rewrites on every run and rebuilds.
const CREDENTIALS = '.credentials.json';

export interface LoginStatus {
  connected: boolean;
  email: string | null;
  expiresAt: string | null;
}

const NOT_CONNECTED: LoginStatus = { connected: false, email: null, expiresAt: null };

const credentialsPath = (dir: string) => join(dir, CREDENTIALS);
const readCredentials = async (dir: string) =>
  existsSync(credentialsPath(dir)) ? readFile(credentialsPath(dir), 'utf8') : null;
const fingerprint = (credentials: string) => createHash('sha256').update(credentials).digest('hex');
const loadRow = async () =>
  (await db.select().from(claudeCodeLogin).where(eq(claudeCodeLogin.id, 1)))[0];

async function cliStatus(dir: string): Promise<LoginStatus> {
  const child = Bun.spawn([claudeBinary(), 'auth', 'status', '--json'], {
    env: childEnv(dir),
    stdout: 'pipe',
    stderr: 'ignore',
    timeout: 20_000,
  });
  const text = await new Response(child.stdout).text();
  await child.exited;
  try {
    const status = JSON.parse(text) as {
      loggedIn?: boolean;
      email?: string;
      loginExpiresAt?: string | null;
    };
    return status.loggedIn
      ? { connected: true, email: status.email ?? null, expiresAt: status.loginExpiresAt ?? null }
      : NOT_CONNECTED;
  } catch {
    return NOT_CONNECTED;
  }
}

let lastSaved = '';

// The folder, the row and `lastSaved` change together, so these operations run one at a time:
// a status read that restores the folder must not interleave with a new sign-in being moved in.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(operation: () => Promise<T>): Promise<T> {
  const run = queue.then(operation, operation);
  queue = run.catch(() => undefined);
  return run;
}

async function save(credentials: string, status: LoginStatus, userId: string | null) {
  const values = {
    files: JSON.stringify({ [CREDENTIALS]: credentials }),
    email: status.email,
    expiresAt: status.expiresAt ? new Date(status.expiresAt) : null,
    updatedAt: new Date(),
    ...(userId ? { connectedByUserId: userId } : {}),
  };
  await db
    .insert(claudeCodeLogin)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: claudeCodeLogin.id, set: values });
  lastSaved = fingerprint(credentials);
}

// Writes the stored sign-in into the folder when the folder has none, and returns it. Null when
// no sign-in is stored: the database decides, so a folder left behind by a sign-out does not
// count.
async function restoreNow() {
  const row = await loadRow();
  const credentials = (JSON.parse(row?.files ?? '{}') as Record<string, string>)[CREDENTIALS];
  if (!row || !credentials) return null;
  if (!existsSync(credentialsPath(CONFIG_DIR))) {
    await mkdir(CONFIG_DIR, { recursive: true });
    await writeFile(credentialsPath(CONFIG_DIR), credentials, { mode: 0o600 });
    lastSaved = fingerprint(credentials);
  }
  return row;
}
export const restore = () => inOrder(restoreNow);

// Stores the credentials when they changed since the last save: the CLI rewrites the token
// when it refreshes it, and the old one stops working.
async function saveIfChangedNow(): Promise<void> {
  const credentials = await readCredentials(CONFIG_DIR);
  if (!credentials || fingerprint(credentials) === lastSaved) return;
  const [status, row] = await Promise.all([cliStatus(CONFIG_DIR), loadRow()]);
  await save(credentials, { ...status, email: status.email ?? row?.email ?? null }, null);
}
export const saveIfChanged = () => inOrder(saveIfChangedNow);

// Moves the sign-in the CLI just made in `dir` into place.
export function adopt(dir: string, userId: string): Promise<void> {
  return inOrder(async () => {
    const credentials = await readCredentials(dir);
    const status = await cliStatus(dir);
    if (!credentials || !status.connected) throw new Error('No sign-in was made');
    await rm(CONFIG_DIR, { recursive: true, force: true });
    await mkdir(CONFIG_DIR, { recursive: true });
    await writeFile(credentialsPath(CONFIG_DIR), credentials, { mode: 0o600 });
    await save(credentials, status, userId);
  });
}

export const currentStatus = () =>
  inOrder(async (): Promise<LoginStatus> => {
    const row = await restoreNow();
    if (!row) return NOT_CONNECTED;
    await saveIfChangedNow();
    const status = await cliStatus(CONFIG_DIR);
    return status.connected ? { ...status, email: status.email ?? row.email } : status;
  });

export const disconnect = () =>
  inOrder(async () => {
    if (existsSync(credentialsPath(CONFIG_DIR))) {
      const child = Bun.spawn([claudeBinary(), 'auth', 'logout'], {
        env: childEnv(CONFIG_DIR),
        stdout: 'ignore',
        stderr: 'ignore',
        timeout: 20_000,
      });
      await child.exited;
    }
    await rm(CONFIG_DIR, { recursive: true, force: true });
    await db.delete(claudeCodeLogin).where(eq(claudeCodeLogin.id, 1));
    lastSaved = '';
  });
