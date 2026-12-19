import type { Subprocess } from 'bun';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HttpError } from '#shared/lib';
import { childEnv, claudeBinary } from './binary';
import { adopt } from './store';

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
  // Resolves once the CLI has ended: true when its sign-in was made the instance's.
  done: Promise<boolean>;
}

let pending: Pending | null = null;

const after = (ms: number) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

// Reads on after the address is found: a CLI that writes to a closed pipe can end with an error.
async function linkFrom(output: ReadableStream<Uint8Array>): Promise<string | null> {
  const reader = output.getReader();
  const decoder = new TextDecoder();
  let seen = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return null;
    seen += decoder.decode(value);
    const found = LINK.exec(seen);
    if (found) {
      void (async () => {
        while (!(await reader.read()).done);
      })();
      return found[0];
    }
  }
}

// Ends the waiting sign-in, or only `target` when it is still the waiting one.
async function endLogin(target?: Pending): Promise<void> {
  if (!pending || (target && pending !== target)) return;
  const { child, dir, timer } = pending;
  pending = null;
  clearTimeout(timer);
  child.kill();
  await rm(dir, { recursive: true, force: true });
}

export const cancelLogin = () => endLogin();

// Starts the CLI's sign-in in a folder of its own, so a sign-in that is already in place stays
// until the new one succeeds, and returns the address the owner opens in a browser. The CLI
// ends when it has the sign-in, with the code given to it or, when the owner's browser is on the
// machine of the api, through its localhost address. Either way the sign-in is then made the
// instance's here, once, as the user who started it.
export async function startLogin(userId: string): Promise<string> {
  await endLogin();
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
    timer: setTimeout(() => void endLogin(current), PENDING_TTL_MS),
    done: child.exited.then(async (code) => {
      let adopted = false;
      if (code === 0 && pending === current) {
        adopted = await adopt(dir, userId).then(
          () => true,
          () => false,
        );
      }
      await endLogin(current);
      return adopted;
    }),
  };
  pending = current;

  const link = await Promise.race([linkFrom(child.stdout), after(URL_TIMEOUT_MS)]);
  if (!link) {
    await endLogin(current);
    throw new HttpError(502, 'Claude Code did not give a sign-in address');
  }
  return link;
}

// Gives the CLI the code the sign-in page showed and waits for it to accept it.
export async function submitCode(code: string): Promise<void> {
  const current = pending;
  if (!current) throw new HttpError(409, 'Start the sign-in first');
  try {
    current.child.stdin.write(`${code.trim()}\n`);
    await current.child.stdin.flush();
  } catch {
    // The CLI has already ended; `done` says whether its sign-in was adopted.
  }
  const adopted = await Promise.race([current.done, after(CODE_TIMEOUT_MS)]);
  if (!adopted) {
    await endLogin(current);
    throw new HttpError(400, 'The code was not accepted. Start the sign-in again.');
  }
}

export const loginPending = () => pending !== null;
