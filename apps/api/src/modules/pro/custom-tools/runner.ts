import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const HOST = join(import.meta.dir, 'host.ts');
const MARK = '__itsaplan_result__';

// The packages a tool file may import. Nothing else is installed for it: bun runs with
// --no-install, so an import of any other package fails instead of fetching it.
const PROVIDED = ['@itsaplan/tools', 'zod'];

export const CALL_TIMEOUT_MS = 30_000;
export const DESCRIBE_TIMEOUT_MS = 10_000;
// What a call may print or return before it is cut off.
export const MAX_OUTPUT_BYTES = 200_000;

export interface DescribedTool {
  name: string;
  label: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

type Answer =
  | { ok: true; tools: DescribedTool[] }
  | { ok: true; result: unknown }
  | { ok: false; error: string };

// A tool file is run by a child process of its own, given nothing of the api's: an empty
// environment, a directory of its own and a time limit. It can still reach the network and the
// disk, so only an instance owner may upload one.
async function runHost(args: string[], input: string, timeoutMs: number): Promise<Answer> {
  const child = Bun.spawn([process.execPath, '--no-install', HOST, ...args], {
    cwd: tmpdir(),
    env: { SystemRoot: process.env.SystemRoot ?? '' },
    stdin: new Blob([input]),
    stdout: 'pipe',
    stderr: 'ignore',
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
  });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of child.stdout) {
    size += chunk.length;
    if (size > MAX_OUTPUT_BYTES) {
      child.kill('SIGKILL');
      return { ok: false, error: 'The tool printed too much' };
    }
    chunks.push(chunk);
  }
  await child.exited;
  const text = Buffer.concat(chunks).toString('utf8');
  const at = text.lastIndexOf(MARK);
  if (at < 0) {
    return {
      ok: false,
      error: child.signalCode ? 'The tool took too long' : 'The tool did not answer',
    };
  }
  try {
    return JSON.parse(text.slice(at + MARK.length)) as Answer;
  } catch {
    return { ok: false, error: 'The tool did not answer' };
  }
}

// The folder of a package: the nearest one above the file its name resolves to.
function rootOf(name: string): string {
  let dir = dirname(Bun.resolveSync(name, import.meta.dir));
  while (!existsSync(join(dir, 'package.json'))) dir = dirname(dir);
  return dir;
}

// Gives the tool files their two packages from the api's own copies. A junction needs no
// privilege on Windows.
async function linkProvided(dir: string): Promise<void> {
  for (const name of PROVIDED) {
    const at = join(dir, 'node_modules', name);
    if (existsSync(at)) continue;
    await mkdir(dirname(at), { recursive: true });
    await symlink(rootOf(name), at, 'junction').catch((error: NodeJS.ErrnoException) => {
      if (error.code !== 'EEXIST') throw error;
    });
  }
}

// The file a package's source is kept in while it runs, named by its content so an upload
// that changed is never run from the old copy.
async function fileOf(source: string): Promise<string> {
  const dir = join(tmpdir(), 'itsaplan-custom-tools');
  await mkdir(dir, { recursive: true });
  await linkProvided(dir);
  const file = join(dir, `${createHash('sha256').update(source).digest('hex').slice(0, 24)}.ts`);
  if (!existsSync(file)) {
    const part = `${file}.${crypto.randomUUID()}`;
    await writeFile(part, source);
    await rename(part, file);
  }
  return file;
}

export async function describeSource(source: string): Promise<DescribedTool[]> {
  const answer = await runHost(['describe', await fileOf(source)], '', DESCRIBE_TIMEOUT_MS);
  if (!answer.ok) throw new Error(answer.error);
  if (!('tools' in answer)) throw new Error('The file did not list its tools');
  return answer.tools;
}

export async function callTool(
  source: string,
  name: string,
  input: Record<string, unknown>,
): Promise<unknown> {
  const answer = await runHost(
    ['run', await fileOf(source), name],
    JSON.stringify(input),
    CALL_TIMEOUT_MS,
  );
  if (!answer.ok) throw new Error(answer.error);
  if (!('result' in answer)) throw new Error('The tool returned nothing');
  return answer.result;
}
