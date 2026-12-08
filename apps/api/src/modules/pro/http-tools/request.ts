import type { ToolConfig } from '@repo/agent-tools';
import { HttpError } from '#shared/lib';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface HttpParam {
  name: string;
  type: 'string' | 'number' | 'boolean';
  in: 'path' | 'query' | 'body';
  required: boolean;
  description?: string;
}

export interface HttpRequestShape {
  method: Method;
  path: string;
  params: HttpParam[];
}

const PLACEHOLDER = /\{([^{}]*)\}/g;
const BLOCKED_HEADERS = new Set([
  'host',
  'content-length',
  'content-type',
  'connection',
  'transfer-encoding',
  'upgrade',
]);

// Refuses a definition that could not be sent, as it is saved.
export function checkShape({ method, path, params }: HttpRequestShape): void {
  if (!path.startsWith('/') || path.startsWith('//') || /[?#%\\\s]/.test(path)) {
    throw new HttpError(400, 'The path starts with one slash and holds no query, % or spaces');
  }
  const segments = path.split('/');
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new HttpError(400, 'The path holds no . or .. segment');
  }
  const names = params.map((param) => param.name);
  if (new Set(names).size !== names.length) {
    throw new HttpError(400, 'Two parameters have the same name');
  }
  if (method === 'GET' && params.some((param) => param.in === 'body')) {
    throw new HttpError(400, 'A GET request has no body');
  }
  const placeholders = new Set([...path.matchAll(PLACEHOLDER)].map((match) => match[1]));
  const inPath = params.filter((param) => param.in === 'path');
  const matched = inPath.every((param) => param.required && placeholders.has(param.name));
  if (!matched || placeholders.size !== inPath.length) {
    throw new HttpError(400, 'Each {name} in the path takes one required path parameter');
  }
}

// The path comes from the tool and its values from the model, while the key belongs to the
// connection: the address is refused unless it stays under the connection's own.
function address(base: string, path: string): URL {
  const root = new URL(base);
  if (root.protocol !== 'https:') throw new Error('The base URL of the connection uses https.');
  if (root.username || root.password || root.search || root.hash) {
    throw new Error('The base URL of the connection holds only an address and a path.');
  }
  const prefix = root.pathname.replace(/\/+$/, '');
  const url = new URL(`${root.origin}${prefix}${path}`);
  if (url.origin !== root.origin || !url.pathname.startsWith(`${prefix}/`)) {
    throw new Error('The request would leave the address of the connection.');
  }
  return url;
}

function pathValue(value: unknown): string {
  const text = value === undefined ? '' : String(value);
  if (text === '' || text === '.' || text === '..' || /[/\\]/.test(text)) {
    throw new Error(`"${text}" cannot be used in a path.`);
  }
  return encodeURIComponent(text);
}

export function buildRequest(
  connection: ToolConfig,
  shape: HttpRequestShape,
  input: Record<string, unknown>,
) {
  const given = shape.params.filter(
    (param) => Object.hasOwn(input, param.name) && input[param.name] !== undefined,
  );
  const path = shape.path.replace(PLACEHOLDER, (_, name: string) =>
    pathValue(Object.hasOwn(input, name) ? input[name] : undefined),
  );
  const url = address(String(connection.url), path);
  for (const param of given.filter((one) => one.in === 'query')) {
    url.searchParams.set(param.name, String(input[param.name]));
  }
  const headers: Record<string, string> = { accept: 'application/json' };
  const key = connection.apiKey ? String(connection.apiKey) : '';
  if (key) {
    const name = String(connection.headerName || 'Authorization')
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9-]+$/.test(name) || BLOCKED_HEADERS.has(name)) {
      throw new Error('The header of the connection cannot hold a key.');
    }
    const bare = name !== 'authorization' || /^\S+\s+\S/.test(key);
    headers[name] = bare ? key : `Bearer ${key}`;
  }
  const inBody = given.filter((one) => one.in === 'body');
  let body: string | undefined;
  if (shape.method !== 'GET' && shape.params.some((param) => param.in === 'body')) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(Object.fromEntries(inBody.map((one) => [one.name, input[one.name]])));
    headers['content-length'] = String(Buffer.byteLength(body));
  }
  return { url: url.href, method: shape.method, headers, body };
}
