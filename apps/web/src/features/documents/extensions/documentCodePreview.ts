import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { drawDiagram } from '../utils/documentDiagrams';
import { inlineMath } from '../utils/inlineMath';

// A code block marked with one of these shows what it draws under the source, so the
// page and its Markdown hold only the source. The libraries load when first needed.
const LANGUAGES = ['math', 'mermaid', 'graphviz', 'abc'];
const MAX_SOURCE = 10_000;
let diagrams = 0;

async function draw(target: HTMLElement, language: string, source: string) {
  if (language === 'math') {
    const { default: katex } = await import('katex');
    katex.render(source, target, { displayMode: true, throwOnError: true, trust: false });
    return;
  }
  if (language === 'graphviz' || language === 'abc') {
    target.innerHTML = await drawDiagram(language, source);
    return;
  }
  const { default: mermaid } = await import('mermaid');
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'neutral',
  });
  const { svg } = await mermaid.render(`document-diagram-${++diagrams}`, source);
  target.innerHTML = svg;
}

function preview(language: string, source: string, failed: string) {
  const target = document.createElement('div');
  target.className = 'document-preview';
  target.contentEditable = 'false';
  target.dir = 'ltr';
  void draw(target, language, source).catch(() => {
    target.textContent = failed;
    target.dataset.failed = 'true';
  });
  return target;
}

function previews(doc: ProseMirrorNode, failed: string) {
  const found: Decoration[] = [];
  doc.descendants((node, position) => {
    if (node.type.name !== 'codeBlock') return;
    const language = String(node.attrs.language ?? '');
    const source = node.textContent.trim();
    if (!LANGUAGES.includes(language) || !source || source.length > MAX_SOURCE) return;
    found.push(
      Decoration.widget(position + node.nodeSize, () => preview(language, source, failed), {
        side: -1,
        key: `${language}:${source}`,
        ignoreSelection: true,
      }),
    );
  });
  return DecorationSet.create(doc, found);
}

function formula(source: string) {
  const target = document.createElement('span');
  target.contentEditable = 'false';
  target.dir = 'ltr';
  target.textContent = source;
  void import('katex').then(({ default: katex }) =>
    katex.render(source, target, { throwOnError: false, trust: false }),
  );
  return target;
}

// A formula in a sentence is drawn in place of its source until the cursor is inside it.
function formulas(state: EditorState, editing: boolean) {
  const found: Decoration[] = [];
  const { from, to } = state.selection;
  state.doc.descendants((node, position) => {
    if (!node.isTextblock || node.type.spec.code) return;
    let text = '';
    // Inline code and nodes that are not text keep their length, so positions still match.
    node.forEach((child) => {
      const literal = child.isText && !child.marks.some((mark) => mark.type.name === 'code');
      text += literal ? child.text : '\n'.repeat(child.nodeSize);
    });
    for (const math of inlineMath(text)) {
      const start = position + 1 + math.from;
      const end = position + 1 + math.to;
      if (editing && from <= end && to >= start) continue;
      found.push(
        Decoration.inline(start, end, { class: 'document-math-source' }),
        Decoration.widget(start, () => formula(math.source), {
          side: -1,
          key: `math:${math.source}`,
          ignoreSelection: true,
        }),
      );
    }
    return false;
  });
  return DecorationSet.create(state.doc, found);
}

export const DocumentCodePreview = Extension.create<{ failed: string }>({
  name: 'documentCodePreview',
  addOptions() {
    return { failed: '' };
  },
  addProseMirrorPlugins() {
    const { failed } = this.options;
    const key = new PluginKey<DecorationSet>('documentCodePreview');
    return [
      new Plugin<DecorationSet>({
        key,
        state: {
          init: (_config, state) => previews(state.doc, failed),
          apply: (tr, set) => (tr.docChanged ? previews(tr.doc, failed) : set),
        },
        props: { decorations: (state) => key.getState(state) },
      }),
      new Plugin({
        props: {
          decorations: (state) => formulas(state, this.editor.isEditable && this.editor.isFocused),
        },
      }),
    ];
  },
});
