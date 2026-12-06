import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import type { Editor } from '@tiptap/react';
import { mailTestDom } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailEditor', () => {
  it('starts from the HTML it is given and reports what is typed as HTML and as text', async () => {
    const { default: MailEditor } = await import('./MailEditor');
    const changes: { html: string; text: string }[] = [];
    let editor: Editor | null = null;
    page.render(
      <MailEditor
        initialHtml="<p>Hello</p>"
        label="Message"
        disabled={false}
        onEditor={(created) => (editor = created)}
        onChange={(html, text) => changes.push({ html, text })}
      />,
    );
    await act(async () => {});
    assert.ok(editor);
    assert.equal((editor as Editor).getHTML(), '<p>Hello</p>');
    act(() => {
      const end = (editor as Editor).state.doc.content.size - 1;
      (editor as Editor).commands.insertContentAt(end, ' world');
    });
    assert.equal(changes.at(-1)!.html, '<p>Hello world</p>');
    assert.equal(changes.at(-1)!.text, 'Hello world');
  });

  const SIGNATURE =
    '<table style="border-collapse:collapse"><tbody><tr>' +
    '<td style="padding:0 16px 0 0;vertical-align:top"><img src="https://site.test/s.png" width="84" height="84" style="border-radius:16px"></td>' +
    '<td style="border-left:3px solid #f5b970;padding-left:16px">' +
    '<p style="margin:0"><span style="color:#043c3c;font-size:20px;font-family:Arial, sans-serif"><b>Solomon Nyamson</b></span></p>' +
    '<p style="margin:0"><span style="color:#5f6368;font-size:16px">Analytics Engineer</span></p>' +
    '<p style="margin:0"><a href="mailto:work@site.test" style="color:#202124">work@site.test</a></p>' +
    '</td></tr></tbody></table>';

  async function open(html: string) {
    const { default: MailEditor } = await import('./MailEditor');
    let editor: Editor | null = null;
    page.render(
      <MailEditor
        initialHtml={html}
        label="Message"
        disabled={false}
        onEditor={(created) => (editor = created)}
        onChange={() => {}}
      />,
    );
    await act(async () => {});
    return editor as unknown as Editor;
  }

  // The editor writes a style the way the browser reads it (rgb colours, spaces), so a style
  // is compared after the browser has read it too.
  const look = (css: string) => {
    const probe = document.createElement('i');
    probe.style.cssText = css;
    return probe.style.cssText;
  };
  const dom = (html: string) => new window.DOMParser().parseFromString(html, 'text/html');
  const styleOf = (html: string, selector: string) =>
    dom(html).querySelector<HTMLElement>(selector)?.getAttribute('style') ?? null;

  it('keeps a signature laid out as a table, with its picture, colours, sizes and divider', async () => {
    const out = (await open(SIGNATURE)).getHTML();
    assert.ok(out.startsWith('<table'));
    assert.equal(styleOf(out, 'table'), look('border-collapse:collapse'));
    assert.equal(styleOf(out, 'td:first-child'), look('padding:0 16px 0 0;vertical-align:top'));
    assert.equal(styleOf(out, 'td + td'), look('border-left:3px solid #f5b970;padding-left:16px'));
    const picture = dom(out).querySelector('img')!;
    assert.equal(picture.getAttribute('src'), 'https://site.test/s.png');
    assert.equal(picture.getAttribute('width'), '84');
    assert.equal(picture.getAttribute('height'), '84');
    assert.equal(picture.getAttribute('style'), look('border-radius:16px'));
    assert.equal(styleOf(out, 'strong') ?? '', '');
    const name = dom(out).querySelector('p span')!;
    assert.equal(
      name.getAttribute('style'),
      look('color:#043c3c;font-family:Arial, sans-serif;font-size:20px'),
    );
    assert.equal(name.textContent, 'Solomon Nyamson');
    assert.equal(dom(out).querySelector('a')!.getAttribute('href'), 'mailto:work@site.test');
    assert.equal(styleOf(out, 'a'), look('color:#202124'));
  });

  it('keeps the same signature when it is pasted in from another program', async () => {
    const editor = await open('<p></p>');
    act(() => editor.view.pasteHTML(SIGNATURE, new window.Event('paste') as ClipboardEvent));
    const out = editor.getHTML();
    assert.ok(out.startsWith('<table'));
    assert.equal(styleOf(out, 'td + td'), look('border-left:3px solid #f5b970;padding-left:16px'));
    assert.equal(dom(out).querySelector('img')!.getAttribute('width'), '84');
    assert.equal(
      styleOf(out, 'p span'),
      look('color:#043c3c;font-family:Arial, sans-serif;font-size:20px'),
    );
  });

  it('drops styles that could load something or move the text out of place', async () => {
    const out = (
      await open(
        '<p style="position:fixed;color:red;background:url(https://x.test/t.png)">Hi</p><img src="data:image/png;base64,AAAA"><img src="http://x.test/a.png">',
      )
    ).getHTML();
    assert.equal(styleOf(out, 'p'), look('color:red'));
    assert.ok(!out.includes('position'));
    assert.ok(!out.includes('url('));
    assert.ok(!out.includes('data:image'));
  });
});
