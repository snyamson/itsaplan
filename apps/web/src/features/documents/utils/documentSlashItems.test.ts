import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Editor } from '@tiptap/core';
import { JSDOM } from 'jsdom';
import { documentEditorExtensions } from '../components/DocumentMarkdownEditor';
import { documentSlashItems } from './documentSlashItems';
import { writeBlocks } from './writeBlocks';

const GLOBALS = [
  'window',
  'document',
  'navigator',
  'Node',
  'NodeFilter',
  'requestAnimationFrame',
] as const;
const previous = new Map<string, PropertyDescriptor | undefined>();
let dom: JSDOM;

before(() => {
  dom = new JSDOM('<!doctype html><div id="editor"></div>');
  dom.window.Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  dom.window.Range.prototype.getBoundingClientRect = () => new dom.window.DOMRect();
  for (const name of GLOBALS) {
    previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    const value =
      name === 'requestAnimationFrame'
        ? (callback: FrameRequestCallback) => setTimeout(callback, 0)
        : name === 'window'
          ? dom.window
          : dom.window[name];
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
});

after(() => {
  dom.window.close();
  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('documentSlashItems', () => {
  for (const [name, language] of [
    ['mindmap', 'mermaid'],
    ['graphviz', 'graphviz'],
    ['abc', 'abc'],
  ] as const) {
    it(`puts the whole ${name} example inside its code block`, () => {
      const editor = new Editor({
        element: document.querySelector('#editor') as HTMLElement,
        extensions: documentEditorExtensions({
          placeholder: '',
          codeBlockLabel: '',
          tableLabel: '',
        }),
        content: '<p>/x</p>',
      });
      const item = documentSlashItems((title) => title, null).find(
        (found) => found.title === name,
      )!;

      item.run({ editor, range: { from: 1, to: 3 } });

      const [block, ...rest] = editor.getJSON().content!;
      assert.equal(block!.type, 'codeBlock');
      assert.equal(block!.attrs!.language, language);
      assert.match((block!.content![0] as { text: string }).text, /\n/);
      assert.deepEqual(
        rest.filter((node) => node.content),
        [],
      );
      editor.destroy();
    });
  }
});

describe('the file item', () => {
  it('is offered only where a file may be added, and opens the picker', () => {
    assert.equal(
      documentSlashItems((title) => title, null).some((item) => item.title === 'file'),
      false,
    );
    let picked = 0;
    const item = documentSlashItems(
      (title) => title,
      null,
      false,
      () => (picked += 1),
    ).find((found) => found.title === 'file')!;
    const editor = new Editor({
      element: document.querySelector('#editor') as HTMLElement,
      extensions: documentEditorExtensions({ placeholder: '', codeBlockLabel: '', tableLabel: '' }),
      content: '<p>/f</p>',
    });
    item.run({ editor, range: { from: 1, to: 3 } });
    assert.equal(picked, 1);
    assert.equal(editor.getText(), '');
    editor.destroy();
  });
});

describe('writeBlocks', () => {
  it('writes blocks as Markdown and as HTML', () => {
    const blocks = [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Checklist' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Plot map' }] },
    ];

    assert.equal(writeBlocks(blocks, 'markdown'), '## Checklist\n\nPlot map');
    assert.match(writeBlocks(blocks, 'html'), /<h2[^>]*>Checklist<\/h2><p[^>]*>Plot map<\/p>/);
  });
});
