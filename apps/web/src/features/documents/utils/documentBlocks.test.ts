import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { Editor } from '@tiptap/core';
import { JSDOM } from 'jsdom';
import { documentEditorExtensions } from '../components/DocumentMarkdownEditor';
import { DocumentHeadingFold, headingFoldKey } from '../extensions/documentHeadingFold';
import { documentBlockMarkdown, moveDocumentBlock, turnDocumentBlock } from './documentBlocks';

let editor: Editor;
const open = (content: string) => {
  editor = new Editor({
    element: document.createElement('div'),
    extensions: documentEditorExtensions({
      placeholder: '',
      codeBlockLabel: 'Code',
      tableLabel: 'Table',
    }),
    content,
  });
  return editor;
};
const shape = () => editor.getJSON().content?.map((node) => node.type);
const start = (index: number) => {
  let found = 0;
  editor.state.doc.forEach((_node, offset, i) => {
    if (i === index) found = offset;
  });
  return found;
};

describe('document blocks', () => {
  const { window } = new JSDOM('<!doctype html>', { pretendToBeVisual: true });
  const names = [
    'window',
    'document',
    'navigator',
    'Node',
    'NodeFilter',
    'HTMLElement',
    'requestAnimationFrame',
  ] as const;
  const originals = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
  before(() => {
    for (const name of names)
      Object.defineProperty(globalThis, name, {
        configurable: true,
        value: window[name] ?? window,
      });
  });
  after(() =>
    names.forEach((name, index) => {
      const original = originals[index];
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    }),
  );
  afterEach(() => editor.destroy());

  it('turns a block into another kind and back', () => {
    open('one\n\ntwo');
    turnDocumentBlock(editor, start(1) + 1, 'bulletList');
    assert.deepEqual(shape(), ['paragraph', 'bulletList']);
    turnDocumentBlock(editor, start(1) + 1, 'heading2');
    assert.deepEqual(shape(), ['paragraph', 'heading']);
    assert.equal(editor.state.doc.child(1).textContent, 'two');
  });

  it('writes one block, or a section, as Markdown', () => {
    open('## Title\n\nbody\n\n## Next');
    assert.equal(documentBlockMarkdown(editor, 1), '## Title\n\nbody');
  });

  it('keeps a callout and a toggle through Markdown', () => {
    open(
      '<div data-type="callout"><p>note</p></div><details><summary>More</summary><div data-type="detailsContent"><p>hidden</p></div></details>',
    );
    const before = shape();
    assert.deepEqual(before?.slice(0, 2), ['callout', 'details']);
    const markdown = (
      editor.storage as unknown as { markdown: { getMarkdown: () => string } }
    ).markdown.getMarkdown();
    editor.commands.setContent(markdown);
    assert.deepEqual(shape(), before);
    assert.match(editor.state.doc.textContent, /noteMorehidden/);
  });

  it('keeps a table of contents through Markdown', () => {
    open('## One\n\n<div data-type="toc"></div>');
    const before = shape();
    assert.equal(before?.[1], 'tableOfContents');
    editor.commands.setContent(
      (
        editor.storage as unknown as { markdown: { getMarkdown: () => string } }
      ).markdown.getMarkdown(),
    );
    assert.deepEqual(shape(), before);
  });

  it('folds a section without changing the page, and opens it when the cursor enters', () => {
    editor = new Editor({
      element: document.createElement('div'),
      extensions: [
        ...documentEditorExtensions({ placeholder: '', codeBlockLabel: '', tableLabel: '' }),
        DocumentHeadingFold,
      ],
      content: '## One\n\nbody\n\n## Two',
    });
    const before = editor.getJSON();
    const hidden = () => editor.view.dom.querySelectorAll('.document-folded').length;
    editor.view.dispatch(editor.state.tr.setMeta(headingFoldKey, 0));
    assert.equal(hidden(), 1);
    assert.deepEqual(editor.getJSON(), before);
    editor.commands.setTextSelection(start(1) + 1);
    assert.equal(hidden(), 0);
  });

  it('keeps tabs, media and the new formats through Markdown', () => {
    open(
      '<p>x<sup>2</sup> <kbd>Ctrl</kbd></p><video src="https://x.y/a.mp4"></video><div data-type="tabs"><div data-type="tab" data-title="One"><p>a</p></div></div>',
    );
    const before = editor.getJSON();
    editor.commands.setContent(
      (
        editor.storage as unknown as { markdown: { getMarkdown: () => string } }
      ).markdown.getMarkdown(),
    );
    const strip = (json: unknown) =>
      JSON.stringify(json).replace(/"blockId":(?:null|"[^"]*"),?/g, '');
    assert.equal(strip(editor.getJSON().content?.slice(0, 3)), strip(before.content?.slice(0, 3)));
  });

  it('moves a block to another boundary and ignores a drop on itself', () => {
    open('one\n\ntwo\n\nthree');
    assert.equal(moveDocumentBlock(editor, 1, editor.state.doc.content.size), true);
    assert.equal(editor.state.doc.textContent, 'twothreeone');
    assert.equal(moveDocumentBlock(editor, 1, 0), false);
  });
});
