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
});
