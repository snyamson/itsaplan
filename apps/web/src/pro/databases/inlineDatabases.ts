import { formatValue } from './formatValue';
import type { SharedDatabase } from './types';
import { applyView } from './viewData';

const BLOCK = /<div\b[^>]*\bdata-type="database"[^>]*>\s*<\/div>/g;
export const UNAVAILABLE = 'This database is private or no longer exists.';

const html = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cell = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

function table(
  database: SharedDatabase,
  format: 'markdown' | 'html',
  members: Map<string, string> | null,
): string {
  const header = database.fields.map((field) => field.name);
  const rows = database.rows.map((row) =>
    database.fields.map((field) => formatValue(field, row.values[String(field.id)], members)),
  );
  if (format === 'html') {
    const line = (cells: string[], tag: string) =>
      `<tr>${cells.map((c) => `<${tag}>${html(c)}</${tag}>`).join('')}</tr>`;
    return `<table><caption>${html(database.name)}</caption>${line(header, 'th')}${rows
      .map((cells) => line(cells, 'td'))
      .join('')}</table>`;
  }
  const line = (cells: string[]) => `| ${cells.map(cell).join(' | ')} |`;
  return [line(header), line(header.map(() => '---')), ...rows.map(line)].join('\n');
}

// An exported page holds no editor to read its databases, so each block is written out as an
// ordinary table of what the exporter may see.
export async function inlineDatabases({
  content,
  format,
  load,
  members,
}: {
  content: string;
  format: 'markdown' | 'html';
  load: (databaseId: number) => Promise<SharedDatabase | null>;
  members: Map<string, string> | null;
}): Promise<string> {
  const blocks = [...content.matchAll(BLOCK)];
  let result = content;
  for (const [block] of blocks) {
    const id = Number(/data-database-id="(\d+)"/.exec(block)?.[1]);
    const viewId = Number(/data-view-id="(\d+)"/.exec(block)?.[1]);
    const database = id ? await load(id) : null;
    const view = database?.views?.find((found) => found.id === viewId);
    const written = database
      ? table(
          view
            ? { ...database, rows: applyView(database.rows, database.fields, view.config, members) }
            : database,
          format,
          members,
        )
      : format === 'html'
        ? `<p>${UNAVAILABLE}</p>`
        : UNAVAILABLE;
    result = result.replace(block, () => written);
  }
  return result;
}
