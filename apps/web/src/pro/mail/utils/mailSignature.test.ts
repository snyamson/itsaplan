import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { signatureText, withSignature } from './mailSignature';

const blank = {
  to: '',
  cc: '',
  bcc: '',
  subject: '',
  text: '',
  quoted: '',
  attachments: [],
};

describe('the signature of new mail', () => {
  it('goes below an empty message, leaving the first line for what you write', () => {
    assert.equal(withSignature(blank, 'Best,\nMe').text, '\n\nBest,\nMe');
    assert.equal(withSignature(blank, null).text, '');
    assert.equal(withSignature(blank, '   ').text, '');
  });

  it('is added once, and never to a draft you opened or text already typed', () => {
    const once = withSignature(blank, 'Me');
    assert.equal(withSignature(once, 'Me').text, once.text);
    assert.equal(withSignature({ ...blank, draftId: 'd1' }, 'Me').text, '');
    assert.equal(withSignature({ ...blank, text: 'Hi' }, 'Me').text, 'Hi');
  });

  it('is read as text when it was stored as HTML', () => {
    assert.equal(signatureText('<p>Best,</p><p>Me &amp; Co</p>'), 'Best,\nMe & Co');
    assert.equal(signatureText('A<br>B'), 'A\nB');
    assert.equal(signatureText('  plain  '), 'plain');
  });
});
