import { mergeAttributes, Node } from '@tiptap/core';
import { isEmbedSrc } from './rules';

// A video from an allowed site. The stored HTML is a link, so a reader without the web
// editor, such as a Markdown file, still reaches it. The web editor draws the frame.
export const Embed = Node.create({
  name: 'embed',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => {
          const src = element.getAttribute('data-src');
          return isEmbedSrc(src) ? src : null;
        },
        renderHTML: (attributes) => (attributes.src ? { 'data-src': attributes.src } : {}),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="embed"]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    const attributes = mergeAttributes(HTMLAttributes, { 'data-type': 'embed' });
    const src = node.attrs.src as string | null;
    return src ? ['div', attributes, ['a', { href: src }, src]] : ['div', attributes];
  },
});
