import { BlockEmbed } from '@repo/editor';
import { ReactNodeViewRenderer } from '@tiptap/react';
import DocumentBlockEmbedView from '../components/DocumentBlockEmbedView';

export const DocumentBlockEmbedNode = BlockEmbed.extend({
  addNodeView() {
    return ReactNodeViewRenderer(DocumentBlockEmbedView, {
      // The shown content has its own links and controls.
      stopEvent: () => true,
    });
  },
});
