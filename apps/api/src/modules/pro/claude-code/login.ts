import type { Subprocess } from 'bun';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HttpError } from '#shared/lib';
import { childEnv, claudeBinary } from './binary';
import { adopt, cliStatus } from './store';

const URL_TIMEOUT_MS = 15_000;
const CODE_TIMEOUT_MS = 30_000;
const PENDING_TTL_MS = 10 * 60_000;
const ESC = String.fromCharCode(27);
const BEL = String.fromCharCode(7);
const LINK = new RegExp(`https://claude\\.ai/oauth/authorize\\?[^\\s${ESC}\\]${BEL}]+`);

interface Pending {
  child: Subprocess<'pipe', 'pipe', 'ignore'>;
  dir: string;
  timer: ReturnType<typeof setTimeout>;
}

let pending: Pending | null = null;

async function discard(): Promise<void> {
  if (!pending) return;
  const { child, dir, timer } = pending;
  pending = null;
  clearTimeout(timer);
  child.kill();
  await rm(dir, { recursive: true, force: true });
}

// Starts the CLI's sign-in in a folder of its own, so a sign-in that is already in place stays
// until the new one succeeds, and returns the address the owner opens in a browser.
export async function startLogin(): Promise<string> {
  await discard();
  const dir = await mkdtemp(join(tmpdir(), 'itsaplan-claude-login-'));
  const child = Bun.spawn([claudeBinary(), 'auth', 'login', '--claudeai'], {
    env: childEnv(dir),
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'ignore',
  });
  const timer = setTimeout(() => void discard(), PENDING_TTL_MS);
  pending = { child, dir, timer };

  const decoder = new TextDecoder();
  let seen = '';
  const url = new Promise<string | null>((resolve) => {
    void (async () => {
      for await (const chunk of child.stdout as ReadableStream<Uint8Array>) {
        seen += decoder.decode(chunk);
        const found = seen.match(LINK);
        if (found) return resolve(found[0]);
      }
      resolve(null);
    })();
  });
  const link = await Promise.race([
    url,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), URL_TIMEOUT_MS)),
  ]);
  if (!link) {
    await discard();
    throw new HttpError(502, 'Claude Code did not give a sign-in address');
  }
  return link;
}

// Gives the CLI the code the sign-in page showed and, once it accepts it, makes the sign-in
// the instance's.
export async function submitCode(code: string, userId: string): Promise<void> {
  if (!pending) throw new HttpError(409, 'Start the sign-in first');
  const current = pending;
  current.child.stdin!.write(`${code.trim()}\n`);
  await current.child.stdin!.flush();
  const exited = await Promise.race([
    current.child.exited,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), CODE_TIMEOUT_MS)),
  ]);
  if (exited !== 0 || !(await cliStatus(current.dir)).connected) {
    await discard();
    throw new HttpError(400, 'The code was not accepted. Start the sign-in again.');
  }
  await adopt(current.dir, userId);
  await discard();
}

export async function cancelLogin(): Promise<void> {
  await discard();
}

export const loginPending = () => pending !== null;
