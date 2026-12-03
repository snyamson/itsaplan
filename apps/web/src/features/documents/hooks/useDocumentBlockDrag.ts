import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import type { Editor } from '@tiptap/react';
import { documentBlockRange, moveDocumentBlock } from '../utils/documentBlocks';

const DRAG_TYPE = 'application/x-document-block';

// The boundary between top-level blocks nearest to the pointer, and its height on screen.
function dropBoundary(editor: Editor, clientY: number) {
  let found: { position: number; y: number } | null = null;
  editor.state.doc.forEach((node, offset) => {
    const element = editor.view.nodeDOM(offset);
    if (!(element instanceof HTMLElement)) return;
    const box = element.getBoundingClientRect();
    for (const edge of [
      { position: offset, y: box.top },
      { position: offset + node.nodeSize, y: box.bottom },
    ])
      if (!found || Math.abs(edge.y - clientY) < Math.abs(found.y - clientY)) found = edge;
  });
  return found as { position: number; y: number } | null;
}

export function useDocumentBlockDrag(editor: Editor, position: number) {
  const dragged = useRef<number | null>(null);
  const [indicator, setIndicator] = useState<number | null>(null);

  useEffect(() => {
    const container = editor.view.dom.closest<HTMLElement>('[data-document-editor]');
    if (!container) return;
    const over = (event: DragEvent) => {
      if (dragged.current === null) return;
      // Captured here so the editor does not treat the drag as one of its own content.
      event.preventDefault();
      event.stopPropagation();
      const boundary = dropBoundary(editor, event.clientY);
      setIndicator(boundary ? boundary.y - container.getBoundingClientRect().top : null);
    };
    const drop = (event: DragEvent) => {
      const from = dragged.current;
      if (from === null) return;
      event.preventDefault();
      event.stopPropagation();
      dragged.current = null;
      setIndicator(null);
      const boundary = dropBoundary(editor, event.clientY);
      if (boundary) moveDocumentBlock(editor, from, boundary.position);
    };
    container.addEventListener('dragover', over, true);
    container.addEventListener('drop', drop, true);
    return () => {
      container.removeEventListener('dragover', over, true);
      container.removeEventListener('drop', drop, true);
    };
  }, [editor]);

  const onDragStart = (event: ReactDragEvent) => {
    const range = documentBlockRange(editor, position);
    if (!range) return;
    dragged.current = range.from;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(DRAG_TYPE, String(range.from));
    const element = editor.view.nodeDOM(range.from);
    if (element instanceof HTMLElement) event.dataTransfer.setDragImage(element, 0, 0);
  };
  const onDragEnd = () => {
    dragged.current = null;
    setIndicator(null);
  };

  return { indicator, onDragStart, onDragEnd };
}
