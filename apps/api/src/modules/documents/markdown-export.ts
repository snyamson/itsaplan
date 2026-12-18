// Markdown for a page's stored editor JSON. A page saved by someone with its public link has
// its `content` written here, so the text search, the API and agents read exactly what the
// editor shows: nothing the visitor sent next to the steps is stored. It follows the page
// schema (collaboration-schema.ts); a node it does not know contributes its text only.

type Json = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: Json[];
};

// What would turn into markup or HTML in the page's markdown. `#`, `|` and `&` only matter
// where the text is read as a heading, a table or an entity, which shows the same text.
const escapeText = (text: string) => text.replace(/[\\*_~`[\]<>]/g, '\\$&');

const attr = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');

const href = (value: unknown) =>
  String(value ?? '').replace(
    /[\s()<>]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
  );

function inline(node: Json): string {
  if (node.type === 'hardBreak') return '  \n';
  if (node.type === 'mention') return `@${String(node.attrs?.username ?? '')}`;
  if (node.type === 'text') return markText(node);
  return (node.content ?? []).map(inline).join('');
}

function markText(node: Json): string {
  const marks = new Set((node.marks ?? []).map((mark) => mark.type));
  const text = node.text ?? '';
  let out = marks.has('code') ? `\`${text.replace(/`/g, "'")}\`` : escapeText(text);
  if (marks.has('kbd')) out = `<kbd>${out}</kbd>`;
  if (marks.has('superscript')) out = `<sup>${out}</sup>`;
  if (marks.has('subscript')) out = `<sub>${out}</sub>`;
  if (marks.has('strike')) out = `~~${out}~~`;
  if (marks.has('italic')) out = `*${out}*`;
  if (marks.has('bold')) out = `**${out}**`;
  const link = node.marks?.find((mark) => mark.type === 'link');
  return link ? `[${out}](${href(link.attrs?.href)})` : out;
}

const indent = (text: string, prefix: string) =>
  text
    .split('\n')
    .map((line) => (line ? prefix + line : line))
    .join('\n');

function list(node: Json, marker: (index: number, item: Json) => string): string {
  return (node.content ?? [])
    .map((item, index) => {
      const mark = marker(index, item);
      const body = blocks(item.content ?? []).trim();
      return `${mark}${indent(body, ' '.repeat(mark.length)).slice(mark.length)}`;
    })
    .join('\n');
}

const cellText = (cell: Json) =>
  blocks(cell.content ?? [])
    .trim()
    .replace(/\|/g, '\\|')
    .replace(/\n+/g, ' ');

function table(node: Json): string {
  const rows = (node.content ?? []).map((row) => (row.content ?? []).map(cellText));
  if (rows.length === 0) return '';
  const width = Math.max(...rows.map((row) => row.length), 1);
  const line = (cells: string[]) =>
    `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
  return [line(rows[0]!), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n');
}

function block(node: Json): string {
  const children = () => blocks(node.content ?? []);
  switch (node.type) {
    case 'paragraph':
      return inline(node);
    case 'heading':
      return `${'#'.repeat(Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6))} ${inline(node)}`;
    case 'blockquote':
    case 'callout':
      return indent(children(), '> ');
    case 'bulletList':
      return list(node, () => '- ');
    case 'orderedList': {
      const start = Number(node.attrs?.start) || 1;
      return list(node, (index) => `${start + index}. `);
    }
    case 'taskList':
      return list(node, (_, item) => (item.attrs?.checked ? '- [x] ' : '- [ ] '));
    case 'horizontalRule':
      return '---';
    case 'codeBlock': {
      const text = (node.content ?? []).map((child) => child.text ?? '').join('');
      const fence = '`'.repeat(
        Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1)),
      );
      const language = String(node.attrs?.language ?? '').replace(/[^\w+#.-]/g, '');
      return `${fence}${language}\n${text}\n${fence}`;
    }
    case 'image':
      return `![${escapeText(String(node.attrs?.alt ?? ''))}](${href(node.attrs?.src)})`;
    case 'file': {
      const name = String(node.attrs?.name ?? node.attrs?.src ?? '');
      return `[${escapeText(name)}](${href(node.attrs?.src)})`;
    }
    case 'video':
    case 'audio':
      return `<${node.type} src="${attr(node.attrs?.src)}"></${node.type}>`;
    case 'embed':
      return `<div data-type="embed" data-src="${attr(node.attrs?.src)}"></div>`;
    case 'table':
      return table(node);
    case 'tab':
      return `**${escapeText(String(node.attrs?.title ?? ''))}**\n\n${children()}`;
    case 'tabs':
    case 'details':
    case 'detailsContent':
    case 'listItem':
    case 'taskItem':
      return children();
    case 'detailsSummary':
      return `**${inline(node)}**`;
    case 'tableOfContents':
    case 'database':
    case 'blockEmbed':
      return '';
    default:
      return inline(node);
  }
}

function blocks(nodes: Json[]): string {
  return nodes
    .map(block)
    .filter((text) => text !== '')
    .join('\n\n');
}

export function documentJsonToMarkdown(json: Record<string, unknown>): string {
  return blocks((json as Json).content ?? []);
}
