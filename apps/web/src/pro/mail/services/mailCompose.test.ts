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
  it('keeps formatting made elsewhere, and splits its own into text and quote', async () => {
    assert.equal((await open('<p><b>Hi</b></p>', 'Hi')).kept, '<p><b>Hi</b></p>');
    assert.equal((await open('<div>Hi</div>', 'Hi')).kept, undefined);
    const own = await open('<div>Hi</div><blockquote data-quote>q</blockquote>', 'Hi');
    assert.equal(own.kept, undefined);
    assert.equal(own.quoted, '<blockquote data-quote>q</blockquote>');
  });
});
