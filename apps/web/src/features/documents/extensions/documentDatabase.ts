import { DatabaseBlock } from '@repo/editor';
import { ReactNodeViewRenderer } from '@tiptap/react';
import DocumentDatabaseView from '../components/DocumentDatabaseView';

export const DocumentDatabase = DatabaseBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(DocumentDatabaseView, {
      // The table's own fields and menus keep their events.
      stopEvent: () => true,
    });
  },
});
