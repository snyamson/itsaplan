import { Extension, type Editor, type Range } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion from '@tiptap/suggestion';
import {
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  ImagePlus,
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
  SquarePlay,
  TriangleAlert,
  ListCollapse,
  List,
  ListOrdered,
  Minus,
  Pilcrow,
  Sigma,
  TableOfContents,
  Workflow,
  Quote,
  SquareCheck,
  SquareCode,
  Table,
  type LucideIcon,
} from 'lucide-react';
import { CALLOUT_KINDS, type CalloutKind } from '@repo/editor';
import EditorSlashMenu, { type SlashMenuRef } from '@/components/common/editor/EditorSlashMenu';
import { toggleDiagram } from '@/components/common/editor/toggleDiagram';

export type SlashItem = {
  title: string;
  icon: LucideIcon;
  // A short name that also finds the item, such as /toc.
  keyword?: string;
  // The Markdown that makes the same block when typed at the start of a line.
  hint?: string;
  // The range covers the typed "/query", which the command removes before acting.
  run: (props: { editor: Editor; range: Range }) => void;
};

export type SlashCommandOptions = {
  // Where the list mounts. Radix makes everything outside the open overlay inert,
  // so it has to be that overlay's element. Defaults to an open dialog, falling
  // back to document.body when the selector matches nothing.
  container?: string;
  // The name of the item, in the reader's language.
  codeBlockLabel: string;
  // Omitted where the editor does not draw ```mermaid blocks, which drops the Diagram item.
  diagramLabel?: string;
  // Omitted where the editor has no table extension, which drops the Table item.
  tableLabel?: string;
  // Omitted where there is nothing to pick from, which drops the Image item.
  image?: { label: string; onPick: () => void };
  // For an editor that registers the task-list extensions but has no rich block
  // menu. An editor that passes `blocks` already has the item there.
  taskListLabel?: string;
  // Items of one editor only, listed after the shared ones.
  extras?: SlashItem[];
  // Editors that expose a richer block schema opt into these commands. Keeping
  // this optional preserves the compact Issue and agent-instruction menus.
  blocks?: {
    paragraph: string;
    headings: [string, string, string, string, string, string];
    bulletList: string;
    orderedList: string;
    taskList: string;
    quote: string;
    divider: string;
    callouts?: Record<CalloutKind, string>;
    embed?: string;
    toggle?: string;
    tableOfContents?: string;
    math?: string;
    mermaid?: string;
  };
  // Items an edition adds. The editor is built once, so they are read each time the menu opens.
  extraItems?: () => SlashItem[];
};

export function buildSlashItems(options: SlashCommandOptions): SlashItem[] {
  const items: SlashItem[] = [];
  if (options.blocks) {
    items.push({
      title: options.blocks.paragraph,
      icon: Pilcrow,
      run: ({ editor, range }) => editor.chain().focus().deleteRange(range).setParagraph().run(),
    });
    const headingIcons = [Heading1, Heading2, Heading3, Heading4, Heading5, Heading6];
    options.blocks.headings.forEach((title, index) => {
      const level = (index + 1) as 1 | 2 | 3 | 4 | 5 | 6;
      items.push({
        title,
        icon: headingIcons[index],
        hint: '#'.repeat(level),
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).setHeading({ level }).run(),
      });
    });
    items.push(
      {
        title: options.blocks.bulletList,
        icon: List,
        hint: '-',
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).toggleBulletList().run(),
      },
      {
        title: options.blocks.orderedList,
        icon: ListOrdered,
        hint: '1.',
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
      },
      {
        title: options.blocks.taskList,
        icon: SquareCheck,
        hint: '[]',
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).toggleTaskList().run(),
      },
      {
        title: options.blocks.quote,
        icon: Quote,
        hint: '>',
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
      },
    );
  }
  if (options.taskListLabel && !options.blocks) {
    items.push({
      title: options.taskListLabel,
      icon: SquareCheck,
      hint: '[]',
      run: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleTaskList().run(),
    });
  }
  items.push({
    title: options.codeBlockLabel,
    icon: SquareCode,
    hint: '```',
    run: ({ editor, range }) => editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  });
  if (options.diagramLabel) {
    items.push({
      title: options.diagramLabel,
      icon: Workflow,
      hint: '```mermaid',
      run: ({ editor, range }) => toggleDiagram(editor, editor.chain().focus().deleteRange(range)),
    });
  }
  if (options.blocks) {
    items.push({
      title: options.blocks.divider,
      icon: Minus,
      hint: '---',
      run: ({ editor, range }) =>
        editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
    });
  }
  const callouts = options.blocks?.callouts;
  if (callouts) {
    const icons = {
      note: Info,
      tip: Lightbulb,
      important: MessageSquareWarning,
      warning: TriangleAlert,
      caution: OctagonAlert,
    };
    for (const kind of CALLOUT_KINDS)
      items.push({
        title: callouts[kind],
        icon: icons[kind],
        keyword: 'callout',
        run: ({ editor, range }) =>
          editor.chain().focus().deleteRange(range).wrapIn('callout', { kind }).run(),
      });
  }
  if (options.blocks?.embed) {
    items.push({
      title: options.blocks.embed,
      icon: SquarePlay,
      keyword: 'video',
      run: ({ editor, range }) =>
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([{ type: 'embed' }, { type: 'paragraph' }])
          .run(),
    });
  }
  if (options.blocks?.toggle) {
    items.push({
      title: options.blocks.toggle,
      icon: ListCollapse,
      run: ({ editor, range }) => editor.chain().focus().deleteRange(range).setDetails().run(),
    });
  }
  if (options.blocks?.tableOfContents) {
    items.push({
      title: options.blocks.tableOfContents,
      icon: TableOfContents,
      keyword: 'toc',
      run: ({ editor, range }) =>
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([{ type: 'tableOfContents' }, { type: 'paragraph' }])
          .run(),
    });
  }
  for (const [language, title, icon] of [
    ['math', options.blocks?.math, Sigma],
    ['mermaid', options.blocks?.mermaid, Workflow],
  ] as const) {
    if (!title) continue;
    items.push({
      title,
      icon,
      run: ({ editor, range }) =>
        editor.chain().focus().deleteRange(range).setCodeBlock({ language }).run(),
    });
  }
  if (options.tableLabel) {
    items.push({
      title: options.tableLabel,
      icon: Table,
      run: ({ editor, range }) =>
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run(),
    });
  }
  if (options.image) {
    items.push({
      title: options.image.label,
      icon: ImagePlus,
      run: ({ editor, range }) => {
        editor.chain().focus().deleteRange(range).run();
        options.image?.onPick();
      },
    });
  }
  return items.concat(options.extras ?? [], options.extraItems?.() ?? []);
}

// Typing "/" opens a list of blocks to insert — how they are reached with nothing
// selected, where the bubble menu has nothing to hang off.
export const SlashCommand = Extension.create<SlashCommandOptions>({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    const { container } = this.options;

    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        char: '/',
        container: container ?? '[data-slot="dialog-content"]',
        items: ({ query }) => {
          const items = buildSlashItems(this.options);
          const needle = query.toLowerCase();
          return items.filter(
            (item) => item.title.toLowerCase().includes(needle) || item.keyword?.startsWith(needle),
          );
        },
        command: ({ editor, range, props }) => props.run({ editor, range }),
        render: () => {
          let component: ReactRenderer<SlashMenuRef> | null = null;
          let unmount: (() => void) | null = null;

          return {
            onStart: (props) => {
              component = new ReactRenderer(EditorSlashMenu, {
                props,
                editor: props.editor,
                // The plugin sets no stacking order; the menu mounts on the body,
                // after the panels it opens over, so an equal z-index still paints it
                // above them.
                className: 'z-50',
              });
              unmount = props.mount(component.element);
            },
            onUpdate: (props) => component?.updateProps(props),
            onKeyDown: (props) => component?.ref?.onKeyDown(props) ?? false,
            onExit: () => {
              unmount?.();
              component?.destroy();
              component = null;
              unmount = null;
            },
          };
        },
      }),
    ];
  },
});
