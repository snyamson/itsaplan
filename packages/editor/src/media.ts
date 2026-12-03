import { mergeAttributes, Node } from '@tiptap/core';
import { isSafeDocumentImageSource } from './rules';

// A video or audio file by its address, held to the same addresses an image may have.
const media = (name: 'video' | 'audio') =>
  Node.create({
    name,
    group: 'block',
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        src: {
          default: null,
          parseHTML: (element) => {
            const src = element.getAttribute('src');
            return isSafeDocumentImageSource(src) ? src : null;
          },
        },
      };
    },
    parseHTML() {
      return [{ tag: name }];
    },
    renderHTML({ HTMLAttributes }) {
      return [name, mergeAttributes(HTMLAttributes, { controls: '', preload: 'metadata' })];
    },
  });

export const Video = media('video');
export const Audio = media('audio');
