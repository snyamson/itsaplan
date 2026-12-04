import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Field, Row } from './types';
import { applyView, chartData, groupRows, monthGrid } from './viewData';

const name: Field = { id: 1, name: 'Name', type: 'text', options: [], position: 1 };
const area: Field = { id: 2, name: 'Area', type: 'number', options: [], position: 2 };
const stage: Field = {
  id: 3,
  name: 'Stage',
  type: 'select',
  options: [
    { id: 'a', name: 'New' },
    { id: 'b', name: 'Done' },
  ],
  position: 3,
};
const fields = [name, area, stage];
const row = (id: number, values: Row['values']): Row => ({ id, values, position: id });
const rows = [
  row(1, { '1': 'Beyin', '2': 10, '3': 'a' }),
  row(2, { '1': 'Eikwe', '2': 2, '3': 'b' }),
  row(3, { '1': 'Atuabo' }),
];
const ids = (list: Row[]) => list.map((found) => found.id);

describe('applyView', () => {
  it('filters by text, choice and number', () => {
    const by = (fieldId: number, op: 'contains' | 'is' | 'gt' | 'empty', value?: string) =>
      ids(applyView(rows, fields, { filters: [{ fieldId, op, value }] }, null));
    assert.deepEqual(by(1, 'contains', 'EI'), [2]);
    assert.deepEqual(by(3, 'is', 'done'), [2]);
    assert.deepEqual(by(2, 'gt', '3'), [1]);
    assert.deepEqual(by(2, 'empty'), [3]);
    assert.deepEqual(by(1, 'contains', ''), [1, 2, 3]);
  });

  it('sorts numbers as numbers and keeps empty cells last both ways', () => {
    const sort = (direction: 'asc' | 'desc') =>
      ids(applyView(rows, fields, { sorts: [{ fieldId: 2, direction }] }, null));
    assert.deepEqual(sort('asc'), [2, 1, 3]);
    assert.deepEqual(sort('desc'), [1, 2, 3]);
  });
});

describe('groupRows', () => {
  it('puts rows with no choice in a group of their own', () => {
    const groups = groupRows(rows, stage, null);
    assert.deepEqual(
      groups.map((group) => [group.label, ids(group.rows)]),
      [
        ['', [3]],
        ['New', [1]],
        ['Done', [2]],
      ],
    );
  });
});

describe('monthGrid', () => {
  it('covers a month in weeks from Monday', () => {
    const weeks = monthGrid(2026, 11);
    assert.equal(weeks[0]![0], '2026-11-30');
    assert.equal(weeks.at(-1)!.at(-1), '2027-01-03');
  });
});

describe('chartData', () => {
  it('counts rows or sums a number column', () => {
    assert.deepEqual(chartData(rows, stage, undefined, null), [
      { name: 'New', value: 1 },
      { name: 'Done', value: 1 },
      { name: '—', value: 1 },
    ]);
    assert.equal(chartData(rows, stage, area, null)[0]!.value, 10);
  });
});
