import { formatValue } from './formatValue';
import type { Field, Filter, Row, Value, ViewConfig } from './types';

type Members = Map<string, string> | null;

const cell = (row: Row, fieldId: number): Value | undefined => row.values[String(fieldId)];

function matches(row: Row, field: Field, filter: Filter, members: Members): boolean {
  const value = cell(row, field.id);
  const empty = value === undefined || value === false;
  if (filter.op === 'empty') return empty;
  if (filter.op === 'not_empty') return !empty;
  // A filter still being filled in keeps every row.
  const wanted = (filter.value ?? '').trim().toLowerCase();
  if (!wanted) return true;
  const text = formatValue(field, value, members).toLowerCase();
  if (filter.op === 'contains') return text.includes(wanted);
  const same = Array.isArray(value)
    ? text.split(', ').includes(wanted)
    : text === wanted || String(value).toLowerCase() === wanted;
  if (filter.op === 'is') return same;
  if (filter.op === 'is_not') return !same;
  if (value === undefined) return false;
  const [left, right] =
    field.type === 'number' ? [Number(value), Number(wanted)] : [String(value), wanted];
  return filter.op === 'gt' ? left > right : left < right;
}

// The rows a view shows, in its order. Filters and sorts on a column that is gone are skipped.
export function applyView(
  rows: Row[],
  fields: Field[],
  config: ViewConfig,
  members: Members,
): Row[] {
  const byId = new Map(fields.map((field) => [field.id, field]));
  const kept = rows.filter((row) =>
    (config.filters ?? []).every((filter) => {
      const field = byId.get(filter.fieldId);
      return !field || matches(row, field, filter, members);
    }),
  );
  const sorts = (config.sorts ?? []).filter((sort) => byId.has(sort.fieldId));
  if (sorts.length === 0) return kept;
  return [...kept].sort((a, b) => {
    for (const { fieldId, direction } of sorts) {
      const field = byId.get(fieldId)!;
      const left = formatValue(field, cell(a, fieldId), members);
      const right = formatValue(field, cell(b, fieldId), members);
      if (left === right) continue;
      // Empty cells stay last whichever way the column is sorted.
      if (!left) return 1;
      if (!right) return -1;
      const order = left.localeCompare(right, undefined, { numeric: true });
      return direction === 'asc' ? order : -order;
    }
    return 0;
  });
}

export const GROUPABLE = ['select', 'member', 'checkbox'];

export type Group = { value: Value | null; label: string; rows: Row[] };

// The columns of a Kanban board: one per choice, with the rows holding none first.
export function groupRows(rows: Row[], field: Field, members: Members): Group[] {
  const choices: { value: Value; label: string }[] =
    field.type === 'checkbox'
      ? [
          { value: false, label: '✗' },
          { value: true, label: '✓' },
        ]
      : field.type === 'member'
        ? [...(members ?? [])].map(([value, label]) => ({ value, label }))
        : field.options.map((option) => ({ value: option.id, label: option.name }));
  const groups: Group[] = choices.map((choice) => ({ ...choice, rows: [] }));
  const none: Group = { value: null, label: '', rows: [] };
  for (const row of rows) {
    let value = cell(row, field.id);
    if (field.type === 'checkbox') value = value === true;
    // A public page's rows carry member names, which stand as their own columns.
    let group = groups.find((found) => found.value === value);
    if (!group && value !== undefined && field.type === 'member') {
      group = { value, label: String(value), rows: [] };
      groups.push(group);
    }
    (group ?? none).rows.push(row);
  }
  return field.type === 'checkbox' || none.rows.length === 0 ? groups : [none, ...groups];
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

// The weeks of a month from Monday, as ISO dates.
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const day = new Date(first);
  day.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const weeks: string[][] = [];
  do {
    const week: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(iso(day));
      day.setUTCDate(day.getUTCDate() + 1);
    }
    weeks.push(week);
  } while (day.getUTCMonth() === first.getUTCMonth());
  return weeks;
}

// One bar per value of the grouping column: how many rows, or the sum of a number column.
export function chartData(
  rows: Row[],
  group: Field,
  value: Field | undefined,
  members: Members,
): { name: string; value: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const name = formatValue(group, cell(row, group.id), members) || '—';
    const amount = value ? Number(cell(row, value.id) ?? 0) : 1;
    totals.set(name, (totals.get(name) ?? 0) + amount);
  }
  return [...totals].map(([name, total]) => ({ name, value: total })).slice(0, 50);
}
