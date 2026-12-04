import { mergeAttributes, Node } from '@tiptap/core';

const positiveId = (value: string | null) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// A project database shown in a page. The page holds only which one; its rows are read from
// the api by whoever may open it.
export const DatabaseBlock = Node.create({
  name: 'database',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      databaseId: {
        default: null,
        parseHTML: (element) => positiveId(element.getAttribute('data-database-id')),
        renderHTML: (attributes) =>
          attributes.databaseId ? { 'data-database-id': String(attributes.databaseId) } : {},
      },
      // The view this page shows; null for the plain table.
      viewId: {
        default: null,
        parseHTML: (element) => positiveId(element.getAttribute('data-view-id')),
        renderHTML: (attributes) =>
          attributes.viewId ? { 'data-view-id': String(attributes.viewId) } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="database"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'database' })];
  },
});
