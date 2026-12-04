import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { contentSecurityPolicy } from './contentSecurityPolicy';

let originalApiUrl: string | undefined;

beforeEach(() => {
  originalApiUrl = process.env.API_URL;
});

afterEach(() => {
  if (originalApiUrl === undefined) delete process.env.API_URL;
  else process.env.API_URL = originalApiUrl;
});

describe('contentSecurityPolicy', () => {
  it('allows requests to the api origin only, without its path', () => {
    process.env.API_URL = 'https://api.example.com/base/';
    assert.match(contentSecurityPolicy(), /connect-src 'self' blob: https:\/\/api\.example\.com;/);
  });

  it('falls back to same-origin requests when the api url is not absolute', () => {
    process.env.API_URL = 'not a url';
    assert.match(contentSecurityPolicy(), /connect-src 'self' blob:;/);
  });

  it('runs only the scripts that carry the nonce, never an inline one without it', () => {
    const policy = contentSecurityPolicy([], 'abc123');
    const scripts = /script-src ([^;]*)/.exec(policy)![1]!;
    assert.match(scripts, /'nonce-abc123'/);
    assert.match(scripts, /'strict-dynamic'/);
    assert.doesNotMatch(scripts, /'unsafe-inline'/);
    assert.doesNotMatch(/script-src ([^;]*)/.exec(contentSecurityPolicy())![1]!, /'unsafe-inline'/);
  });

  // Without these the attachment previews stay blank: the engines cannot compile,
  // the PDF worker cannot start, and a document's own fonts do not load.
  it('lets the document engines compile, start a worker and load fonts', () => {
    const policy = contentSecurityPolicy();
    assert.match(policy, /script-src [^;]*'(wasm-unsafe-eval|unsafe-eval)'/);
    assert.match(policy, /worker-src 'self' blob:;/);
    assert.match(policy, /font-src 'self' data: blob:;/);
  });
});
