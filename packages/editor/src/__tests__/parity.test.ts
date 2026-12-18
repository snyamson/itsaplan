import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createDocument, Editor } from '@tiptap/core';
import { JSDOM } from 'jsdom';
import { Markdown } from 'tiptap-markdown';
import { documentExtensions } from '../document';
import { markdownToDocumentJson } from '../markdown';

// markdownToDocumentJson repeats tiptap-markdown's parse steps. This keeps it equal to
// what the web editor builds from the same Markdown, across tiptap-markdown upgrades.

const globals = ['window', 'document', 'navigator', 'Node', 'NodeFilter', 'HTMLElement'] as const;
const previous = globals.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
const { window } = new JSDOM('<!doctype html>');
beforeAll(() => {
  for (const name of globals)
    Object.defineProperty(globalThis, name, { configurable: true, value: window[name] });
});
afterAll(() => {
  globals.forEach((name, index) => {
    const descriptor = previous[index];
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  });
});

function editorJson(content: string) {
  const editor = new Editor({
    extensions: [
      ...documentExtensions(),
      Markdown.configure({ html: true, linkify: true, breaks: true }),
    ],
  });
  const storage = editor.storage as unknown as {
    markdown: { parser: { parse: (markdown: string) => string } };
  };
  const json = createDocument(
    storage.markdown.parser.parse(content),
    editor.schema,
    editor.options.parseOptions,
  ).toJSON();
  editor.destroy();
  return JSON.parse(JSON.stringify(json));
}

const samples = [
  '# Title\n\n## Sub *em* **strong** ~~gone~~ `code`\n\nline one\nline two  \nhard break',
  '- a\n  - nested @alice\n- b\n\n1. one\n2. two\n\n7. seven\n\n0. zero',
  '- [ ] todo\n- [x] done\n  - [ ] nested\n- plain\n\n3. three\n4. [ ] four\n5. five',
  '| Left | Center | Right |\n| :--- | :---: | ---: |\n| @bob | `a\\|b` | [x](https://x.y) |',
  '```ts\nconst a = 1;\n\n```\n\n    indented\n\n> quote\n> > nested\n\n---',
  'Mail name@example.com, @@double, @end. and https://auto.link/path?q=1 <https://angle.link>',
  '![alt](https://x.y/a.png "title") ![rel](/media/a.png)\n\ntext <img src="https://x.y/b.png" width="120" style="max-width: 50%"> after',
  '[![linked](https://x.y/a.png)](https://x.y/p)\n\ntext <a href="/docs/1"><img src="https://x.y/b.png" width="120"></a> after [x ![in](https://x.y/c.png)](https://x.y)',
  '<p style="text-align: center">centered</p>\n\n<h2 style="text-align: right">right</h2>\n\n<span style="color: rgb(255, 0, 0)">red</span> <mark data-color="#ff0">hi</mark>',
  '<table><tr><th colspan="2">merged</th></tr><tr><td>a</td><td>b</td></tr></table>\n\n<div>raw <b>html</b></div>',
  '<div data-type="callout" data-callout="warning"><p>w</p></div>\n\n<div data-type="embed" data-src="https://player.vimeo.com/video/1"></div>',
  'x<sup>2</sup> H<sub>2</sub>O <kbd>Ctrl</kbd>',
  '<video src="https://x.y/a.mp4"></video>\n\n<audio src="https://x.y/a.mp3"></audio>\n\n<div data-type="tabs"><div data-type="tab" data-title="One"><p>a</p></div></div>',
  '<div data-type="file" data-src="/projects/1.A/documents/2/assets/0b4d1d43-8c60-4b6c-8bd8-0a5a3c4a8b7e/raw" data-name="Plan.pdf" data-size="2048"><a href="/x">Plan.pdf</a></div>',
  '<div data-type="file" data-src="javascript:alert(1)" data-name="a" data-size="-5"></div>',
  '<div data-type="database" data-database-id="7"></div>',
  '<div data-type="block-embed" data-source-document="5" data-source-block="abc"></div>',
  '<div data-type="callout"><p>note</p></div>\n\n<details><summary>More</summary><div data-type="detailsContent"><p>hidden</p></div></details>',
  '<div data-type="toc"></div>\n\n```mermaid\ngraph TD; a-->b\n```\n\n```math\nx^2\n```',
  '<a href="javascript:alert(1)">bad</a> <a href="https://ok.y" target="_top">ok</a> <script>x</script>',
  '<div data-document-block="template" data-ref="12"></div>\n\nafter\n\n<div data-document-block="template" data-ref="13">\n\n# inner\n\ntext\n\n</div>\n\n<div data-document-block="Bad" data-ref="1"></div>',
];

describe('markdownToDocumentJson', () => {
  for (const sample of samples)
    it(`reads ${JSON.stringify(sample.slice(0, 40))} as the web editor does`, () => {
      expect(markdownToDocumentJson(sample, window)).toEqual(editorJson(sample));
    });
});
