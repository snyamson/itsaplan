import { TableOfContents } from '@repo/editor';

type Labels = { title: string; empty: string };

export const DocumentTableOfContents = TableOfContents.extend<Labels>({
  addOptions() {
    return { title: '', empty: '' };
  },
  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement('div');
      dom.dataset.type = 'toc';
      dom.contentEditable = 'false';
      let shown = '';

      const render = () => {
        const headings: { position: number; level: number; text: string }[] = [];
        editor.state.doc.descendants((node, position) => {
          if (node.type.name === 'heading' && node.textContent.trim())
            headings.push({ position, level: Number(node.attrs.level), text: node.textContent });
        });
        const next = JSON.stringify(headings);
        if (next === shown) return;
        shown = next;
        const title = document.createElement('p');
        title.className = 'document-toc-title';
        title.textContent = headings.length ? this.options.title : this.options.empty;
        const top = Math.min(...headings.map((heading) => heading.level));
        dom.replaceChildren(
          title,
          ...headings.map((heading) => {
            const link = document.createElement('button');
            link.type = 'button';
            link.className = 'document-toc-link';
            link.dir = 'auto';
            link.style.paddingInlineStart = `${(heading.level - top) * 0.875}rem`;
            link.textContent = heading.text;
            link.addEventListener('click', () => {
              const element = editor.view.nodeDOM(heading.position);
              // Moving the cursor there opens any fold that hides the heading.
              if (editor.isEditable) editor.commands.setTextSelection(heading.position + 1);
              if (element instanceof HTMLElement) element.scrollIntoView({ block: 'start' });
            });
            return link;
          }),
        );
      };

      render();
      editor.on('update', render);
      return {
        dom,
        ignoreMutation: () => true,
        stopEvent: (event) => event.target instanceof HTMLButtonElement,
        destroy: () => {
          editor.off('update', render);
        },
      };
    };
  },
});
