import { Callout, type CalloutKind } from '@repo/editor';
import { mergeAttributes } from '@tiptap/core';

// Each kind carries its name in words, so it is not told apart by colour alone.
export const DocumentCallout = Callout.extend<{ names: Partial<Record<CalloutKind, string>> }>({
  addOptions() {
    return { names: {} };
  },
  renderHTML({ node, HTMLAttributes }) {
    const name = this.options.names[node.attrs.kind as CalloutKind];
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'callout',
        ...(name ? { 'data-label': name } : {}),
      }),
      0,
    ];
  },
});
