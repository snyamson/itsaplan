import { describe, expect, it } from 'bun:test';
import { buildRequest, checkShape, type HttpParam } from '../../http-tools/request';

const connection = { url: 'https://api.example.com/v1/', apiKey: 'secret-key' };

const param = (name: string, where: HttpParam['in'], required = true): HttpParam => ({
  name,
  type: 'string',
  in: where,
  required,
});

describe('HTTP tool request', () => {
  it('puts each parameter where it is declared', () => {
    const request = buildRequest(
      connection,
      {
        method: 'POST',
        path: '/sites/{site}/posts',
        params: [param('site', 'path'), param('draft', 'query', false), param('title', 'body')],
      },
      { site: 'my blog', draft: 'yes', title: 'Hello', other: 'dropped' },
    );
    expect(request.url).toBe('https://api.example.com/v1/sites/my%20blog/posts?draft=yes');
    expect(request.headers.authorization).toBe('Bearer secret-key');
    expect(request.body).toBe('{"title":"Hello"}');
  });

  it('sends the key alone in a header of its own, and a scheme as given', () => {
    const shape = { method: 'GET' as const, path: '/me', params: [] };
    expect(
      buildRequest({ ...connection, headerName: 'X-Api-Key' }, shape, {}).headers['x-api-key'],
    ).toBe('secret-key');
    expect(
      buildRequest({ ...connection, apiKey: 'Token abc' }, shape, {}).headers.authorization,
    ).toBe('Token abc');
    expect(() => buildRequest({ ...connection, headerName: 'Host' }, shape, {})).toThrow('header');
  });

  it('refuses a path value that would leave its segment', () => {
    const shape = {
      method: 'GET' as const,
      path: '/posts/{id}',
      params: [param('id', 'path')],
    };
    for (const id of ['..', '.', '', '../admin', 'a\\b']) {
      expect(() => buildRequest(connection, shape, { id })).toThrow('path');
    }
    expect(() => buildRequest(connection, shape, {})).toThrow('path');
  });

  it('never leaves the address of the connection', () => {
    for (const path of ['/../admin', '/%2e%2e/admin']) {
      expect(() => buildRequest(connection, { method: 'GET', path, params: [] }, {})).toThrow(
        'leave',
      );
    }
    const odd = buildRequest(
      connection,
      { method: 'GET', path: '/@evil.example/x', params: [] },
      {},
    );
    expect(new URL(odd.url).host).toBe('api.example.com');
  });

  it('sends over https only', () => {
    const shape = { method: 'GET' as const, path: '/me', params: [] };
    expect(() => buildRequest({ url: 'http://api.example.com' }, shape, {})).toThrow('https');
  });

  it('refuses a definition that cannot be sent', () => {
    const bad = [
      { method: 'GET' as const, path: '//evil.example/x', params: [] },
      { method: 'GET' as const, path: 'https://evil.example', params: [] },
      { method: 'GET' as const, path: '/a?b=1', params: [] },
      { method: 'GET' as const, path: '/a/..', params: [] },
      { method: 'GET' as const, path: '/%2e%2e%2fadmin', params: [] },
      { method: 'GET' as const, path: '/a/{id}', params: [] },
      { method: 'GET' as const, path: '/a', params: [param('id', 'path')] },
      { method: 'GET' as const, path: '/a/{id}', params: [param('id', 'path', false)] },
      { method: 'GET' as const, path: '/a', params: [param('q', 'body')] },
      { method: 'GET' as const, path: '/a', params: [param('q', 'query'), param('q', 'query')] },
    ];
    for (const shape of bad) expect(() => checkShape(shape)).toThrow();
  });
});
