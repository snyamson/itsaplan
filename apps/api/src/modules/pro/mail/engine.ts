import { HttpError } from '#shared/lib';
import type { MailConfig } from './config';

const JMAP_USING = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'];
// The engine's answers that mean "not yours or not there", as opposed to a fault.
const NOT_FOUND_ERRORS = new Set(['invalidArguments', 'notFound']);

export const unavailable = () => new HttpError(502, 'The mail service is not available');

// The address is the operator's own, on the private network, so it is not SSRF-guarded.
// `userId` is the engine user to act for; the address lookup acts for nobody.
export async function engineFetch(
  config: MailConfig,
  userId: string | null,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bridge ${config.secret}`);
  if (userId) headers.set('x-bridge-user', userId);
  const response = await fetch(config.url + path, {
    ...init,
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(config.timeoutMs),
  }).catch(() => {
    throw unavailable();
  });
  if (response.status === 401 || response.status === 403 || response.status >= 500) {
    throw unavailable();
  }
  return response;
}

export type JmapCall = [method: string, args: Record<string, unknown>];

// Method calls on the user's own account, answered in order. A later call may refer to an
// earlier one by its position ("0", "1", …).
export async function jmapRequest(
  config: MailConfig,
  userId: string,
  calls: JmapCall[],
): Promise<unknown[]> {
  const response = await engineFetch(config, userId, '/jmap/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      using: JMAP_USING,
      methodCalls: calls.map(([method, args], index) => [
        method,
        { accountId: userId, ...args },
        String(index),
      ]),
    }),
  });
  const body = (await response.json().catch(() => null)) as {
    methodResponses?: [string, { type?: string }, string][];
  } | null;
  const answers = body?.methodResponses;
  if (!response.ok || !answers || answers.length < calls.length) throw unavailable();
  return calls.map(([method], index) => {
    const [name, result] = answers[index]!;
    if (name === method) return result;
    if (name === 'error' && NOT_FOUND_ERRORS.has(result?.type ?? '')) {
      throw new HttpError(404, 'Not found');
    }
    throw unavailable();
  });
}

export async function jmapCall<T>(
  config: MailConfig,
  userId: string,
  method: string,
  args: Record<string, unknown>,
): Promise<T> {
  const [result] = await jmapRequest(config, userId, [[method, args]]);
  return result as T;
}
