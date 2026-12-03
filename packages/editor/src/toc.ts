import { mergeAttributes, Node } from '@tiptap/core';

// The list of a page's headings. Only its place is stored: the web editor draws the list
// from the headings, and Markdown keeps the place as HTML.
export const TableOfContents = Node.create({
  name: 'tableOfContents',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-type="toc"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'toc' })];
  },
});
