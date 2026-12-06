import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

const originalFetch = globalThis.fetch;
afterEach(() => void (globalThis.fetch = originalFetch));

const open = async (html: string, text: string) => {
  const { openMailDraft } = await import('./mailCompose.service');
  globalThis.fetch = (async () =>
    Response.json({
      to: '',
      cc: '',
      bcc: '',
      subject: '',
      html,
      text,
      attachments: [],
    })) as unknown as typeof fetch;
  return openMailDraft('d1');
};

describe('opening a draft', () => {
  it('opens the formatting of a draft, apart from its quoted original', async () => {
    const elsewhere = await open('<p><b>Hi</b></p>', 'Hi');
    assert.equal(elsewhere.bodyHtml, '<p><b>Hi</b></p>');
    assert.equal(elsewhere.quoted, '');
    const own = await open('<p>Hi</p><blockquote data-quote>q</blockquote>', 'Hi');
    assert.equal(own.bodyHtml, '<p>Hi</p>');
    assert.equal(own.quoted, '<blockquote data-quote>q</blockquote>');
  });

  it('starts from the plain text when a draft has no HTML', async () => {
    assert.equal((await open('', 'Just text')).bodyHtml, '<p>Just text</p>');
  });
});
