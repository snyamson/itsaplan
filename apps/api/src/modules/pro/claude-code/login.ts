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
// The CLI prints the address as a terminal hyperlink, so the escape codes end it.
const LINK = new RegExp(`https://claude\\.ai/oauth/authorize\\?[^\\s${ESC}\\]${BEL}]+`);

interface Pending {
  child: Subprocess<'pipe', 'pipe', 'ignore'>;
  dir: string;
  timer: ReturnType<typeof setTimeout>;
  submitting: boolean;
}

let pending: Pending | null = null;

const after = (ms: number) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

async function linkFrom(output: ReadableStream<Uint8Array>): Promise<string | null> {
  const decoder = new TextDecoder();
  let seen = '';
  for await (const chunk of output) {
    seen += decoder.decode(chunk);
    const found = LINK.exec(seen);
    if (found) return found[0];
  }
  return null;
}

export async function cancelLogin(): Promise<void> {
  if (!pending) return;
  const { child, dir, timer } = pending;
  pending = null;
  clearTimeout(timer);
  child.kill();
  await rm(dir, { recursive: true, force: true });
}

// Starts the CLI's sign-in in a folder of its own, so a sign-in that is already in place stays
// until the new one succeeds, and returns the address the owner opens in a browser. When the
// owner's browser is on the machine of the api, the CLI finishes on its own through its
// localhost address and no code is given: the sign-in is then made the instance's here.
export async function startLogin(userId: string): Promise<string> {
  await cancelLogin();
  const dir = await mkdtemp(join(tmpdir(), 'itsaplan-claude-login-'));
  const child = Bun.spawn([claudeBinary(), 'auth', 'login', '--claudeai'], {
    env: childEnv(dir),
    stdin: 'pipe',
    stdout: 'pipe',
    stderr: 'ignore',
  });
  const current: Pending = {
    child,
    dir,
    timer: setTimeout(() => void cancelLogin(), PENDING_TTL_MS),
    submitting: false,
  };
  pending = current;
  void child.exited
    .then(async (code) => {
      if (pending !== current || current.submitting || code !== 0) return;
      if ((await cliStatus(dir)).connected) await adopt(dir, userId);
      if (pending === current) await cancelLogin();
    })
    .catch(() => cancelLogin());

  const link = await Promise.race([linkFrom(child.stdout), after(URL_TIMEOUT_MS)]);
  if (!link) {
    await cancelLogin();
    throw new HttpError(502, 'Claude Code did not give a sign-in address');
  }
  return link;
}

// Gives the CLI the code the sign-in page showed and, once it accepts it, makes the sign-in
// the instance's.
export async function submitCode(code: string, userId: string): Promise<void> {
  if (!pending) throw new HttpError(409, 'Start the sign-in first');
  const { child, dir } = pending;
  pending.submitting = true;
  child.stdin.write(`${code.trim()}\n`);
  await child.stdin.flush();
  const exited = await Promise.race([child.exited, after(CODE_TIMEOUT_MS)]);
  if (exited !== 0 || !(await cliStatus(dir)).connected) {
    await cancelLogin();
    throw new HttpError(400, 'The code was not accepted. Start the sign-in again.');
  }
  await adopt(dir, userId);
  await cancelLogin();
}

export const loginPending = () => pending !== null;
