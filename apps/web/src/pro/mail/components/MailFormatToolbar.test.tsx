import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import type { Editor } from '@tiptap/react';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

async function render(html = '<p>Hello</p>') {
  const { default: MailEditor } = await import('./MailEditor');
  const { default: MailFormatToolbar } = await import('./MailFormatToolbar');
  const { useState } = await import('react');
  function Harness({ onReady }: { onReady: (editor: Editor | null) => void }) {
    const [editor, setEditor] = useState<Editor | null>(null);
    return (
      <>
        <MailEditor
          initialHtml={html}
          label="Message"
          disabled={false}
          onEditor={(created) => {
            setEditor(created);
            onReady(created);
          }}
          onChange={() => {}}
        />
        <MailFormatToolbar editor={editor} disabled={false} />
      </>
    );
  }
  let editor: Editor | null = null;
  page.render(<Harness onReady={(created) => (editor = created)} />);
  await act(async () => {});
  act(() => {
    editor!.commands.selectAll();
  });
  return () => editor!;
}

const setValue = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });

describe('MailFormatToolbar', () => {
  it('formats the selection with the buttons, and clears it again', async () => {
    const editor = await render();
    page.click(page.button(words.bold));
    assert.ok(editor().getHTML().includes('<strong>Hello</strong>'));
    page.click(page.button(words.italic));
    page.click(page.button(words.underline));
    page.click(page.button(words.strike));
    const html = editor().getHTML();
    for (const tag of ['<em>', '<u>', '<s>']) assert.ok(html.includes(tag), tag);
    page.click(page.button(words.clearFormatting));
    assert.equal(editor().getHTML(), '<p>Hello</p>');
    page.click(page.button(words.bulletList));
    assert.ok(editor().getHTML().includes('<ul>'));
    page.click(page.button(words.numberedList));
    assert.ok(editor().getHTML().includes('<ol>'));
    page.click(page.button(words.quote));
    assert.ok(editor().getHTML().includes('<blockquote>'));
  });

  it('makes a link from an address, adds a scheme when there is none, and refuses a script', async () => {
    const editor = await render();
    page.click(page.button(words.link));
    const field = () => document.querySelector<HTMLInputElement>('input[name="linkAddress"]')!;
    setValue(field(), 'javascript:alert(1)');
    page.click(page.button(words.apply));
    assert.ok(!editor().getHTML().includes('<a'));

    setValue(field(), 'example.com/page');
    page.click(page.button(words.apply));
    assert.ok(editor().getHTML().includes('href="https://example.com/page"'));
    page.click(page.button(words.link));
    page.click(page.button(words.removeLink));
    assert.ok(!editor().getHTML().includes('<a'));
  });

  it('is not a form, so it can sit inside one, and Enter applies the address', async () => {
    const editor = await render();
    page.click(page.button(words.insertImage));
    const field = document.querySelector<HTMLInputElement>('input[name="imageAddress"]')!;
    assert.equal(field.closest('form'), null);
    setValue(field, 'site.test/logo.png');
    act(() => {
      field.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      );
    });
    assert.ok(editor().getHTML().includes('<img src="https://site.test/logo.png"'));
  });

  it('puts in a picture by its web address, and refuses one that is not secure', async () => {
    const editor = await render();
    page.click(page.button(words.insertImage));
    const field = () => document.querySelector<HTMLInputElement>('input[name="imageAddress"]')!;
    setValue(field(), 'http://site.test/logo.png');
    page.click(page.button(words.apply));
    assert.ok(!editor().getHTML().includes('<img'));

    setValue(field(), 'site.test/logo.png');
    page.click(page.button(words.apply));
    assert.ok(editor().getHTML().includes('<img src="https://site.test/logo.png"'));
    assert.equal(document.querySelector('input[name="imageAddress"]'), null);
  });
});
