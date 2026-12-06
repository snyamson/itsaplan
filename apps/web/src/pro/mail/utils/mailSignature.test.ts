import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chosenSignature, withSignature } from './mailSignature';

const blank = {
  to: '',
  cc: '',
  bcc: '',
  subject: '',
  text: '',
  quoted: '',
  attachments: [],
};
const SIGNATURE = '<p><strong>Ama</strong></p><p><img src="https://site.test/logo.png"></p>';

describe('the signature of a message', () => {
  it('goes below an empty message, leaving the first line for what you write', () => {
    assert.equal(withSignature(blank, SIGNATURE).bodyHtml, `<p></p>${SIGNATURE}`);
    assert.equal(withSignature(blank, null).bodyHtml, undefined);
    assert.equal(withSignature(blank, '  <p></p> ').bodyHtml, undefined);
  });

  it('goes above the quoted text of a reply, since the quote is added after the message', () => {
    const reply = { ...blank, inReplyTo: 'a@mail.test', quoted: '<blockquote>Hi</blockquote>' };
    const seed = withSignature(reply, SIGNATURE);
    assert.equal(seed.bodyHtml, `<p></p>${SIGNATURE}`);
    assert.equal(seed.quoted, '<blockquote>Hi</blockquote>');
  });

  it('is not added twice, nor to a draft that was opened, nor to a message with text', () => {
    const once = withSignature(blank, SIGNATURE);
    assert.equal(withSignature(once, SIGNATURE).bodyHtml, once.bodyHtml);
    assert.equal(withSignature({ ...blank, draftId: 'd1' }, SIGNATURE).bodyHtml, undefined);
    assert.equal(withSignature({ ...blank, text: 'Hi' }, SIGNATURE).bodyHtml, undefined);
  });
});

describe('which signature a message gets', () => {
  const list = {
    signatures: [
      { id: 'a', html: '<p>A</p>' },
      { id: 'b', html: '<p>B</p>' },
    ],
    newId: 'a',
    replyId: 'b',
  };
  it('takes the one for new mail, or for replies and forwards, or none', () => {
    assert.equal(chosenSignature(list, {}), '<p>A</p>');
    assert.equal(chosenSignature(list, { inReplyTo: 'x' }), '<p>B</p>');
    assert.equal(chosenSignature(list, { forwardOf: 'x' }), '<p>B</p>');
    assert.equal(chosenSignature({ ...list, replyId: null }, { inReplyTo: 'x' }), null);
    assert.equal(chosenSignature({ ...list, newId: 'gone' }, {}), null);
    assert.equal(chosenSignature(undefined, {}), null);
  });
});
