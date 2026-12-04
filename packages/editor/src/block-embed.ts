import { mergeAttributes, Node } from '@tiptap/core';
import { isBlockId } from './rules';

// A block of another page, shown as it is now. The page holds only where it is; the content
// is read from the api by whoever may open that page.
export const BlockEmbed = Node.create({
  name: 'blockEmbed',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      sourceDocumentId: {
        default: null,
        parseHTML: (element) => {
          const id = Number(element.getAttribute('data-source-document'));
          return Number.isInteger(id) && id > 0 ? id : null;
        },
        renderHTML: (attributes) =>
          attributes.sourceDocumentId
            ? { 'data-source-document': String(attributes.sourceDocumentId) }
            : {},
      },
      sourceBlockId: {
        default: null,
        parseHTML: (element) => {
          const id = element.getAttribute('data-source-block');
          return isBlockId(id) ? id : null;
        },
        renderHTML: (attributes) =>
          attributes.sourceBlockId ? { 'data-source-block': attributes.sourceBlockId } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="block-embed"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'block-embed' })];
  },
});
