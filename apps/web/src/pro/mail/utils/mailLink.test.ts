import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { linkHref } from './mailLink';

describe('a link address', () => {
  it('keeps web and mail addresses, adds https:// to a bare one, and refuses other schemes', () => {
    assert.equal(linkHref(' https://a.test/x '), 'https://a.test/x');
    assert.equal(linkHref('mailto:a@b.test'), 'mailto:a@b.test');
    assert.equal(linkHref('a.test/page'), 'https://a.test/page');
    assert.equal(linkHref('javascript:alert(1)'), null);
    assert.equal(linkHref('data:text/html,x'), null);
    assert.equal(linkHref('  '), null);
  });
});
