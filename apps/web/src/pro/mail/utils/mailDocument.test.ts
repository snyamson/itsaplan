import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasRemoteContent, mailDocument, textDocument } from './mailDocument';

const clean = (html: string, showRemote = false, inline: Record<string, string> = {}) =>
  mailDocument(html, { showRemote, inline });
// What follows the document's own head: the sender's part.
const body = (html: string, showRemote = false, inline: Record<string, string> = {}) =>
  clean(html, showRemote, inline).split('<body>')[1]!;

describe('showing a message', () => {
  it('removes everything that could run or send', () => {
    const out = body(
      '<script>alert(1)</script><img src="x" onerror="alert(1)">' +
        '<form action="https://evil.test"><input name="p"><button>go</button></form>' +
        '<meta http-equiv="refresh" content="0;url=https://evil.test">' +
        '<base href="https://evil.test"><iframe src="https://evil.test"></iframe>' +
        '<object data="x"></object><a href="javascript:alert(1)">a</a><p onclick="x()">kept</p>',
    );
    for (const gone of ['<script', 'onerror', 'onclick', '<form', '<input', '<button', '<meta']) {
      assert.ok(!out.includes(gone), gone);
    }
    for (const gone of ['<base', '<iframe', '<object', 'javascript:', 'evil.test']) {
      assert.ok(!out.includes(gone), gone);
    }
    assert.ok(out.includes('<p>kept</p>'));
  });

  it('forbids anything but its own styles and carried pictures', () => {
    const out = clean('<p>x</p>');
    assert.ok(
      out.includes("default-src 'none'; style-src 'unsafe-inline'; img-src data:\""),
      out.slice(0, 300),
    );
    assert.ok(clean('<p>x</p>', true).includes('img-src data: https:"'));
  });

  it('opens links elsewhere, without a way back', () => {
    const out = body('<a href="https://example.test/a">a</a><a href="mailto:a@mail.test">m</a>');
    assert.equal(out.match(/target="_blank"/g)?.length, 2);
    assert.equal(out.match(/rel="noopener noreferrer"/g)?.length, 2);
  });

  it('keeps outside content inert until asked for', () => {
    const html =
      '<img src="https://track.test/p.png" srcset="https://track.test/2.png 2x">' +
      '<div style="background:url(https://track.test/bg.png)">x</div>' +
      '<style>@import "https://track.test/s.css"; p{background:url("https://track.test/c.png")}</style>' +
      '<table background="https://track.test/t.png"><tr><td>y</td></tr></table>';
    assert.ok(!body(html).includes('track.test'));
    const shown = body(html, true);
    assert.ok(shown.includes('src="https://track.test/p.png"'));
    assert.equal(hasRemoteContent(html), true);
    assert.equal(hasRemoteContent('<p>nothing outside</p>'), false);
  });

  it('puts carried pictures in place', () => {
    const out = body('<img src="cid:logo@x"><img src="cid:gone">', false, {
      'logo@x': 'data:image/png;base64,AAAA',
    });
    assert.ok(out.includes('src="data:image/png;base64,AAAA"'));
    assert.ok(!out.includes('cid:'));
  });

  it('shows plain text as text', () => {
    const out = textDocument('a < b <script>alert(1)</script>\nnext');
    assert.ok(out.includes('a &lt; b &lt;script&gt;'));
    assert.ok(!out.includes('<script'));
    assert.ok(out.includes('white-space:pre-wrap'));
  });
});
