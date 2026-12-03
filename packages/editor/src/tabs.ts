import { mergeAttributes, Node } from '@tiptap/core';

export const MAX_TABS = 8;
export const MAX_TAB_TITLE = 80;

export const Tab = Node.create({
  name: 'tab',
  content: 'block+',
  defining: true,
  isolating: true,
  addAttributes() {
    return {
      title: {
        default: '',
        parseHTML: (element) => (element.getAttribute('data-title') ?? '').slice(0, MAX_TAB_TITLE),
        renderHTML: (attributes) => ({ 'data-title': attributes.title }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-type="tab"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'tab' }), 0];
  },
});

export const Tabs = Node.create({
  name: 'tabs',
  group: 'block',
  content: 'tab+',
  defining: true,
  isolating: true,
  parseHTML() {
    return [{ tag: 'div[data-type="tabs"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'tabs' }), 0];
  },
});
