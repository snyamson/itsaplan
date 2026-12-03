import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// Folding is the reader's own view of a page: it is not stored and not shared.
export const headingFoldKey = new PluginKey<Set<number>>('documentHeadingFold');

// The blocks under a heading, up to the next heading of the same or a higher level.
function sections(doc: ProseMirrorNode) {
  const blocks: { node: ProseMirrorNode; from: number; to: number }[] = [];
  doc.forEach((node, from) => blocks.push({ node, from, to: from + node.nodeSize }));
  return blocks.flatMap((block, index) => {
    if (block.node.type.name !== 'heading') return [];
    const rest = blocks.slice(index + 1);
    const end = rest.findIndex(
      (next) =>
        next.node.type.name === 'heading' && next.node.attrs.level <= block.node.attrs.level,
    );
    const body = end === -1 ? rest : rest.slice(0, end);
    return body.length ? [{ heading: block, body }] : [];
  });
}

function decorations(state: EditorState, label: string) {
  const folded = headingFoldKey.getState(state)!;
  const found: Decoration[] = [];
  for (const { heading, body } of sections(state.doc)) {
    const closed = folded.has(heading.from);
    found.push(
      Decoration.widget(
        heading.from + 1,
        (view) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'document-fold';
          button.contentEditable = 'false';
          button.setAttribute('aria-label', label);
          button.setAttribute('aria-expanded', String(!closed));
          button.addEventListener('mousedown', (event) => event.preventDefault());
          button.addEventListener('click', () =>
            view.dispatch(view.state.tr.setMeta(headingFoldKey, heading.from)),
          );
          return button;
        },
        { side: -1, key: `fold-${heading.from}-${closed}`, ignoreSelection: true },
      ),
    );
    if (closed)
      for (const block of body)
        found.push(Decoration.node(block.from, block.to, { class: 'document-folded' }));
  }
  return DecorationSet.create(state.doc, found);
}

export const DocumentHeadingFold = Extension.create<{ label: string }>({
  name: 'documentHeadingFold',
  addOptions() {
    return { label: '' };
  },
  addProseMirrorPlugins() {
    const { label } = this.options;
    return [
      new Plugin<Set<number>>({
        key: headingFoldKey,
        state: {
          init: () => new Set(),
          apply(tr, folded, _old, state) {
            const next = new Set<number>();
            for (const position of folded) {
              const mapped = tr.mapping.mapResult(position);
              if (!mapped.deleted) next.add(mapped.pos);
            }
            const toggled = tr.getMeta(headingFoldKey) as number | undefined;
            if (toggled !== undefined && !next.delete(toggled)) next.add(toggled);
            // A cursor that lands in a hidden block, by typing, search or a jump, opens it.
            if (tr.selectionSet && toggled === undefined) {
              const { from } = state.selection;
              for (const { heading, body } of sections(state.doc))
                if (next.has(heading.from) && from >= body[0]!.from && from < body.at(-1)!.to)
                  next.delete(heading.from);
            }
            return next;
          },
        },
        props: { decorations: (state) => decorations(state, label) },
      }),
    ];
  },
});
