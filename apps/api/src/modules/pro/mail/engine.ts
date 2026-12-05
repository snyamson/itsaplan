import { HttpError } from '#shared/lib';
import type { MailConfig } from './config';

const JMAP_USING = ['urn:ietf:params:jmap:core', 'urn:ietf:params:jmap:mail'];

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

// One JMAP method call on the user's own account.
export async function jmapCall<T>(
  config: MailConfig,
  userId: string,
  method: string,
  args: Record<string, unknown>,
): Promise<T> {
  const response = await engineFetch(config, userId, '/jmap/api', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      using: JMAP_USING,
      methodCalls: [[method, { accountId: userId, ...args }, '0']],
    }),
  });
  const body = (await response.json().catch(() => null)) as {
    methodResponses?: [string, T, string][];
  } | null;
  const [name, result] = body?.methodResponses?.[0] ?? [];
  if (!response.ok || name !== method) throw unavailable();
  return result as T;
}
