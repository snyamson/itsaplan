import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export type TableInput = { fields: { name: string }[]; rows: string[][] };

// The header row names the columns. A table with merged cells, or past a database's limits,
// stays a table.
export function tableToDatabase(table: ProseMirrorNode): TableInput | null {
  const rows: string[][] = [];
  let plain = true;
  table.forEach((row) => {
    const cells: string[] = [];
    row.forEach((cell) => {
      if (cell.attrs.colspan > 1 || cell.attrs.rowspan > 1) plain = false;
      cells.push(cell.textBetween(0, cell.content.size, '\n').slice(0, 10_000));
    });
    rows.push(cells);
  });
  const [header, ...body] = rows;
  if (!plain || !header?.length || header.length > 50 || body.length > 5_000) return null;
  return { fields: header.map((name) => ({ name: name.trim().slice(0, 100) })), rows: body };
}
