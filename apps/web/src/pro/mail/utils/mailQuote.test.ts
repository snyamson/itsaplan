import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { splitQuotedHtml, splitQuotedText } from './mailQuote';

const parse = (html: string) => new JSDOM(html).window.document;

describe('folding away the text a reply quotes (plain text)', () => {
  it('cuts at the "wrote:" line that introduces the quote', () => {
    const text =
      'Thanks!\n\nOn Tue, Dec 1, 2026 at 10:00 AM Ama <a@b.test> wrote:\n> old line\n> more';
    assert.deepEqual(splitQuotedText(text), {
      main: 'Thanks!',
      quoted: 'On Tue, Dec 1, 2026 at 10:00 AM Ama <a@b.test> wrote:\n> old line\n> more',
    });
  });

  it('cuts a trailing block of quoted lines, but leaves answers written between quoted lines', () => {
    assert.deepEqual(splitQuotedText('Yes.\n> a\n> b'), { main: 'Yes.', quoted: '> a\n> b' });
    const inline = '> question one\nAnswer one\n> question two\nAnswer two';
    assert.deepEqual(splitQuotedText(inline), { main: inline, quoted: '' });
  });

  it('leaves a message that quotes nothing whole', () => {
    assert.deepEqual(splitQuotedText('Just text.'), { main: 'Just text.', quoted: '' });
  });
});

describe('folding away the text a reply quotes (formatted mail)', () => {
  it('cuts a quote that ends the message', () => {
    const { main, quoted } = splitQuotedHtml(
      '<p>Hi</p><div class="gmail_quote"><blockquote>old words</blockquote></div>',
      parse,
    );
    assert.equal(main, '<p>Hi</p>');
    assert.ok(quoted.includes('old words'));
  });

  it('cuts a quote in the style of other clients', () => {
    assert.ok(splitQuotedHtml('<p>Hi</p><blockquote type="cite">old</blockquote>', parse).quoted);
    assert.ok(splitQuotedHtml('<p>Hi</p><div id="divRplyFwdMsg">old</div>', parse).quoted);
  });

  it('leaves a quote that has more written after it', () => {
    const html = '<blockquote type="cite">question</blockquote><p>My answer</p>';
    assert.deepEqual(splitQuotedHtml(html, parse), { main: html, quoted: '' });
  });

  it('leaves a message without a quote whole', () => {
    assert.deepEqual(splitQuotedHtml('<p>Just this</p>', parse), {
      main: '<p>Just this</p>',
      quoted: '',
    });
  });
});
