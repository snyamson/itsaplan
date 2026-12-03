import { mergeAttributes, Node } from '@tiptap/core';
import { CALLOUT_KINDS, type CalloutKind } from './rules';

// Markdown has no callout, so tiptap-markdown writes one as HTML, which reads back.
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      kind: {
        default: 'note',
        parseHTML: (element) => {
          const kind = element.getAttribute('data-callout') as CalloutKind;
          return CALLOUT_KINDS.includes(kind) ? kind : 'note';
        },
        renderHTML: (attributes) => ({ 'data-callout': attributes.kind }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'callout' }), 0];
  },
});
