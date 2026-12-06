import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { imageSrc, linkHref } from './mailLink';

describe('a picture address', () => {
  it('keeps a secure web address, adds https:// to a bare one, and refuses everything else', () => {
    assert.equal(imageSrc(' https://a.test/logo.png '), 'https://a.test/logo.png');
    assert.equal(imageSrc('a.test/logo.png'), 'https://a.test/logo.png');
    for (const bad of [
      'http://a.test/x.png',
      'data:image/png;base64,AAAA',
      'javascript:alert(1)',
      'blob:x',
      '  ',
      'https://',
    ]) {
      assert.equal(imageSrc(bad), null, bad);
    }
  });
});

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
