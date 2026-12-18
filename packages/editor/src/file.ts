import { mergeAttributes, Node } from '@tiptap/core';
import { isFileName, isFileSize, isSafeDocumentImageSource } from './rules';

// A file attached to the page, such as a PDF or a spreadsheet, kept as an upload of the
// page. The stored HTML holds a link to the file, so a reader without the web editor, such
// as a Markdown file, still reaches it. The web editor draws the card.
export const FileBlock = Node.create({
  name: 'file',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => {
          const src = element.getAttribute('data-src');
          return isSafeDocumentImageSource(src) ? src : null;
        },
        renderHTML: (attributes) => (attributes.src ? { 'data-src': attributes.src } : {}),
      },
      name: {
        default: null,
        parseHTML: (element) => {
          const name = element.getAttribute('data-name');
          return isFileName(name) ? name : null;
        },
        renderHTML: (attributes) => (attributes.name ? { 'data-name': attributes.name } : {}),
      },
      size: {
        default: null,
        parseHTML: (element) => {
          const size = Number(element.getAttribute('data-size'));
          return isFileSize(size) ? size : null;
        },
        renderHTML: (attributes) =>
          typeof attributes.size === 'number' ? { 'data-size': String(attributes.size) } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="file"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const attributes = mergeAttributes(HTMLAttributes, { 'data-type': 'file' });
    const src = node.attrs.src as string | null;
    const name = (node.attrs.name as string | null) ?? src;
    return src ? ['div', attributes, ['a', { href: src }, name]] : ['div', attributes];
  },
});
