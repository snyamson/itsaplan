import { Audio, Video, isSafeDocumentImageSource } from '@repo/editor';
import type { NodeViewRenderer } from '@tiptap/core';
import { documentLinkForm } from '../utils/documentLinkForm';

type Labels = { field: string; add: string; invalid: string };

const view =
  (tag: 'video' | 'audio', labels: Labels): NodeViewRenderer =>
  ({ node, editor, getPos }) => {
    const dom = document.createElement('div');
    dom.dataset.type = tag;
    dom.contentEditable = 'false';
    const src = node.attrs.src as string | null;
    if (isSafeDocumentImageSource(src)) {
      const player = document.createElement(tag);
      player.controls = true;
      player.preload = 'metadata';
      player.src = src;
      dom.append(player);
      return { dom, ignoreMutation: () => true };
    }
    if (!editor.isEditable) return { dom, ignoreMutation: () => true };
    dom.append(
      documentLinkForm(labels, (value) => {
        const position = getPos();
        const valid = isSafeDocumentImageSource(value);
        if (valid && editor.isEditable && position !== undefined)
          editor.view.dispatch(editor.state.tr.setNodeAttribute(position, 'src', value));
        return valid;
      }),
    );
    return { dom, ignoreMutation: () => true, stopEvent: () => true };
  };

export const DocumentVideo = Video.extend<Labels>({
  addOptions() {
    return { field: '', add: '', invalid: '' };
  },
  addNodeView() {
    return view('video', this.options);
  },
});

export const DocumentAudio = Audio.extend<Labels>({
  addOptions() {
    return { field: '', add: '', invalid: '' };
  },
  addNodeView() {
    return view('audio', this.options);
  },
});
