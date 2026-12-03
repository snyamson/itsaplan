import { Embed, embedSrc, isEmbedSrc } from '@repo/editor';

import { documentLinkForm } from '../utils/documentLinkForm';

type Labels = { field: string; add: string; invalid: string; title: string };

export const DocumentEmbed = Embed.extend<Labels>({
  addOptions() {
    return { field: '', add: '', invalid: '', title: '' };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('div');
      dom.dataset.type = 'embed';
      dom.contentEditable = 'false';
      const src = node.attrs.src as string | null;

      if (isEmbedSrc(src)) {
        const frame = document.createElement('iframe');
        frame.src = src;
        frame.title = this.options.title;
        frame.loading = 'lazy';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.setAttribute(
          'sandbox',
          'allow-scripts allow-same-origin allow-popups allow-presentation',
        );
        dom.append(frame);
        return { dom, ignoreMutation: () => true };
      }

      if (!editor.isEditable) return { dom, ignoreMutation: () => true };
      const form = documentLinkForm(this.options, (value) => {
        const next = embedSrc(value);
        const position = getPos();
        if (next && editor.isEditable && position !== undefined)
          editor.view.dispatch(editor.state.tr.setNodeAttribute(position, 'src', next));
        return next !== null;
      });
      dom.append(form);
      return { dom, ignoreMutation: () => true, stopEvent: () => true };
    };
  },
});
