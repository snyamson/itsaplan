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
// The CLI's other file, .claude.json, is a cache it rewrites on every run and rebuilds itself.
const FILES = ['.credentials.json'];
const MAX_FILE_BYTES = 2_000_000;

export interface LoginStatus {
  connected: boolean;
  email: string | null;
  expiresAt: string | null;
}

const NOT_CONNECTED: LoginStatus = { connected: false, email: null, expiresAt: null };

async function readFiles(dir: string): Promise<Record<string, string> | null> {
  const files: Record<string, string> = {};
  for (const name of FILES) {
    const path = join(dir, name);
    if (!existsSync(path)) continue;
    const text = await readFile(path, 'utf8');
    if (text.length > MAX_FILE_BYTES) throw new Error(`${name} is too large`);
    files[name] = text;
  }
  return files['.credentials.json'] ? files : null;
}

export async function cliStatus(dir: string): Promise<LoginStatus> {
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
const digest = (files: Record<string, string>) =>
  createHash('sha256').update(JSON.stringify(files)).digest('hex');

// Writes the stored sign-in into the folder when the folder has none. False when no sign-in is
// stored: the database decides, so a folder left behind by a sign-out does not count.
export async function restore(): Promise<boolean> {
  const [row] = await db.select().from(claudeCodeLogin).where(eq(claudeCodeLogin.id, 1));
  if (!row) return false;
  if (existsSync(join(CONFIG_DIR, '.credentials.json'))) return true;
  const files = JSON.parse(row.files) as Record<string, string>;
  await mkdir(CONFIG_DIR, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    if (FILES.includes(name)) await writeFile(join(CONFIG_DIR, name), text, { mode: 0o600 });
  }
  lastSaved = digest(files);
  return true;
}

// Stores the folder's files when they changed since the last save: the CLI rewrites the token
// when it refreshes it, and the old one stops working.
export async function saveIfChanged(
  userId: string | null = null,
  known?: LoginStatus,
): Promise<void> {
  const files = await readFiles(CONFIG_DIR);
  if (!files || digest(files) === lastSaved) return;
  const status = known ?? (await cliStatus(CONFIG_DIR));
  const [kept] = await db.select().from(claudeCodeLogin).where(eq(claudeCodeLogin.id, 1));
  const values = {
    files: JSON.stringify(files),
    email: status.email ?? (known ? null : kept?.email) ?? null,
    expiresAt: status.expiresAt ? new Date(status.expiresAt) : null,
    updatedAt: new Date(),
    ...(userId ? { connectedByUserId: userId } : {}),
  };
  await db
    .insert(claudeCodeLogin)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: claudeCodeLogin.id, set: values });
  lastSaved = digest(files);
}

// Moves the sign-in the CLI just made in `dir` into place.
export async function adopt(dir: string, userId: string): Promise<void> {
  const files = await readFiles(dir);
  if (!files) throw new Error('No sign-in was made');
  const status = await cliStatus(dir);
  await rm(CONFIG_DIR, { recursive: true, force: true });
  await mkdir(CONFIG_DIR, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    await writeFile(join(CONFIG_DIR, name), text, { mode: 0o600 });
  }
  lastSaved = '';
  await saveIfChanged(userId, status);
}

export async function currentStatus(): Promise<LoginStatus> {
  if (!(await restore())) return NOT_CONNECTED;
  await saveIfChanged();
  const status = await cliStatus(CONFIG_DIR);
  if (status.email || !status.connected) return status;
  const [row] = await db.select().from(claudeCodeLogin).where(eq(claudeCodeLogin.id, 1));
  return { ...status, email: row?.email ?? null };
}

export async function disconnect(): Promise<void> {
  if (existsSync(join(CONFIG_DIR, '.credentials.json'))) {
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
}
