import { MAX_TABS, MAX_TAB_TITLE, Tabs } from '@repo/editor';

type Labels = { tab: string; add: string; name: string };

// Which tab is open is the reader's own, so it stays in the view and is not stored.
export const DocumentTabs = Tabs.extend<Labels>({
  addOptions() {
    return { tab: '', add: '', name: '' };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let current = node;
      let active = 0;
      const dom = document.createElement('div');
      dom.dataset.type = 'tabs';
      const bar = document.createElement('div');
      bar.className = 'document-tabs-bar';
      bar.contentEditable = 'false';
      const panels = document.createElement('div');
      panels.className = 'document-tabs-panels';
      dom.append(bar, panels);

      const button = (text: string, run: () => void) => {
        const element = document.createElement('button');
        element.type = 'button';
        element.textContent = text;
        element.addEventListener('click', run);
        return element;
      };
      const tabPosition = (index: number) => {
        let at = (getPos() ?? 0) + 1;
        for (let i = 0; i < index; i += 1) at += current.child(i).nodeSize;
        return at;
      };
      const render = () => {
        active = Math.min(active, current.childCount - 1);
        dom.dataset.active = String(active);
        const items: HTMLElement[] = [];
        current.forEach((tab, _offset, index) => {
          const title = (tab.attrs.title as string) || `${this.options.tab} ${index + 1}`;
          if (index === active && editor.isEditable) {
            const input = document.createElement('input');
            input.value = tab.attrs.title as string;
            input.placeholder = title;
            input.maxLength = MAX_TAB_TITLE;
            input.size = Math.max(title.length, 6);
            input.setAttribute('aria-label', this.options.name);
            input.addEventListener('change', () => {
              if (editor.isEditable)
                editor.view.dispatch(
                  editor.state.tr.setNodeAttribute(tabPosition(index), 'title', input.value),
                );
            });
            input.addEventListener('keydown', (event) => {
              if (event.key === 'Enter') input.blur();
            });
            items.push(input);
            return;
          }
          const select = button(title, () => {
            active = index;
            render();
          });
          select.setAttribute('aria-pressed', String(index === active));
          items.push(select);
        });
        if (editor.isEditable && current.childCount < MAX_TABS) {
          const add = button('+', () => {
            const end = (getPos() ?? 0) + current.nodeSize - 1;
            active = current.childCount;
            editor
              .chain()
              .insertContentAt(end, { type: 'tab', content: [{ type: 'paragraph' }] })
              .focus(end + 2)
              .run();
          });
          add.setAttribute('aria-label', this.options.add);
          items.push(add);
        }
        bar.replaceChildren(...items);
      };

      render();
      return {
        dom,
        contentDOM: panels,
        update: (next) => {
          if (next.type !== current.type) return false;
          current = next;
          // A rename in progress keeps its field.
          if (!(
            document.activeElement instanceof HTMLInputElement &&
            bar.contains(document.activeElement)
          ))
            render();
          return true;
        },
        stopEvent: (event) => bar.contains(event.target as Node),
        ignoreMutation: (mutation) => !panels.contains(mutation.target as Node),
      };
    };
  },
});
