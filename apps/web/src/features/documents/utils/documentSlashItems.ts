import {
  AudioLines,
  Blocks,
  Calendar,
  ChartColumn,
  LayoutGrid,
  List,
  SquareKanban,
  File as FileIcon,
  FileInput,
  FileSymlink,
  Keyboard,
  LayoutTemplate,
  Music,
  Waypoints,
  Network,
  PanelTop,
  Radical,
  Smile,
  Subscript,
  Superscript,
  Table2,
  Video,
} from 'lucide-react';
import type { SlashItem } from '@/lib/tiptap-slash-command';

const DATABASE_VIEWS = [
  ['databaseList', 'list', List, 'list'],
  ['databaseCards', 'cards', LayoutGrid, 'card'],
  ['databaseKanban', 'kanban', SquareKanban, 'kanban'],
  ['databaseCalendar', 'calendar', Calendar, 'calendar'],
  ['databaseChart', 'chart', ChartColumn, 'chart'],
] as const;

export type DocumentInsertDialog =
  | 'emoji'
  | 'linkPage'
  | 'insertPage'
  | 'template'
  | 'liveBlock'
  | 'database'
  | `database-${(typeof DATABASE_VIEWS)[number][1]}`;

type Name =
  | 'emoji'
  | 'linkPage'
  | 'insertPage'
  | 'template'
  | 'liveBlock'
  | 'database'
  | (typeof DATABASE_VIEWS)[number][0]
  | 'inlineMath'
  | 'mindmap'
  | 'graphviz'
  | 'abc'
  | 'superscript'
  | 'subscript'
  | 'keyboard'
  | 'tabs'
  | 'video'
  | 'audio'
  | 'file';

// The "/" items only Docs pages have. `open` is left out where there is no project to
// search, which drops the two items that pick a page.
export function documentSlashItems(
  title: (name: Name) => string,
  open: ((dialog: DocumentInsertDialog) => void) | null,
  databases = false,
  // Opens the file picker. Left out where the reader may not add files.
  pickFile: (() => void) | null = null,
): SlashItem[] {
  const item = (
    name: Name,
    icon: SlashItem['icon'],
    run: SlashItem['run'],
    keyword?: string,
  ): SlashItem => ({ title: title(name), icon, run, keyword });
  const format =
    (mark: 'superscript' | 'subscript' | 'kbd'): SlashItem['run'] =>
    ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setMark(mark).run();
  const block =
    (type: 'video' | 'audio'): SlashItem['run'] =>
    ({ editor, range }) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent([{ type }, { type: 'paragraph' }])
        .run();
  const dialog =
    (name: DocumentInsertDialog): SlashItem['run'] =>
    ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).run();
      open?.(name);
    };

  const source =
    (language: string, starter: string): SlashItem['run'] =>
    ({ editor, range }) =>
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setCodeBlock({ language })
        // A string would be read as Markdown and leave the code block after its first line.
        .insertContent({ type: 'text', text: starter })
        .run();

  return [
    item('emoji', Smile, dialog('emoji')),
    item(
      'inlineMath',
      Radical,
      ({ editor, range }) =>
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent('$x$')
          // The x is selected, so typing replaces it.
          .setTextSelection({ from: range.from + 1, to: range.from + 2 })
          .run(),
      'formula',
    ),
    item('mindmap', Network, source('mermaid', 'mindmap\n  root((Topic))\n    Idea'), 'mind'),
    item('graphviz', Waypoints, source('graphviz', 'digraph {\n  a -> b\n}'), 'dot'),
    item('abc', Music, source('abc', 'X:1\nT:Tune\nM:4/4\nK:C\nCDEF GABc|'), 'abc'),
    item('superscript', Superscript, format('superscript'), 'sup'),
    item('subscript', Subscript, format('subscript'), 'sub'),
    item('keyboard', Keyboard, format('kbd'), 'kbd'),
    item(
      'tabs',
      PanelTop,
      ({ editor, range }) => {
        const tab = { type: 'tab', content: [{ type: 'paragraph' }] };
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertContent([{ type: 'tabs', content: [tab, tab] }, { type: 'paragraph' }])
          .run();
      },
      'tab',
    ),
    ...(pickFile
      ? [
          item(
            'file',
            FileIcon,
            ({ editor, range }) => {
              editor.chain().focus().deleteRange(range).run();
              pickFile();
            },
            'attach pdf doc',
          ),
        ]
      : []),
    item('video', Video, block('video'), 'mp4'),
    item('audio', AudioLines, block('audio'), 'mp3'),
    ...(open
      ? [
          item('linkPage', FileSymlink, dialog('linkPage'), 'page'),
          item('insertPage', FileInput, dialog('insertPage')),
          item('template', LayoutTemplate, dialog('template'), 'template'),
          item('liveBlock', Blocks, dialog('liveBlock'), 'live'),
          ...(databases
            ? [
                item('database', Table2, dialog('database'), 'db'),
                ...DATABASE_VIEWS.map(([name, view, icon, keyword]) =>
                  item(name, icon, dialog(`database-${view}`), keyword),
                ),
              ]
            : []),
        ]
      : []),
  ];
}
