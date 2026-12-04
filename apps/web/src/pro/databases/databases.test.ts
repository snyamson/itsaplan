import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Schema } from '@tiptap/pm/model';
import { formatValue } from './formatValue';
import { inlineDatabases, UNAVAILABLE } from './inlineDatabases';
import { parseInput } from './parseInput';
import { tableToDatabase } from './tableToDatabase';
import type { Field, FieldType } from './types';

const field = (type: FieldType, id = 1): Field => ({
  id,
  name: type,
  type,
  options: [
    { id: 'a', name: 'New' },
    { id: 'b', name: 'Done' },
  ],
  position: id,
});
const members = new Map([['u1', 'Ama']]);

describe('formatValue', () => {
  it('writes each type as text', () => {
    assert.equal(formatValue(field('select'), 'b', members), 'Done');
    assert.equal(formatValue(field('multi_select'), ['a', 'b'], members), 'New, Done');
    assert.equal(formatValue(field('member'), 'u1', members), 'Ama');
    assert.equal(formatValue(field('member'), 'gone', members), '');
    assert.equal(formatValue(field('member'), 'Ama', null), 'Ama');
    assert.equal(formatValue(field('checkbox'), true, members), '✓');
    assert.equal(formatValue(field('text'), undefined, members), '');
  });
});

describe('parseInput', () => {
  it('reads numbers and links, and keeps what does not fit open', () => {
    assert.equal(parseInput(field('number'), '1,5'), undefined);
    assert.equal(parseInput(field('number'), '1.5'), 1.5);
    assert.equal(parseInput(field('number'), '  '), null);
    assert.equal(parseInput(field('url'), 'example.com'), undefined);
    assert.equal(parseInput(field('url'), 'https://x.y'), 'https://x.y');
  });
});

describe('inlineDatabases', () => {
  const database = {
    name: 'Farms',
    fields: [field('text')],
    rows: [{ id: 1, position: 1, values: { '1': 'a|b <img onerror=x>' } }],
  };
  const block = '<div data-type="database" data-database-id="7"></div>';

  it('writes a Markdown table with pipes escaped', async () => {
    const out = await inlineDatabases({
      content: block,
      format: 'markdown',
      load: async () => database,
      members,
    });
    assert.equal(out, '| text |\n| --- |\n| a\\|b <img onerror=x> |');
  });

  it('writes only the rows of the view the page shows', async () => {
    const out = await inlineDatabases({
      content: '<div data-type="database" data-database-id="7" data-view-id="3"></div>',
      format: 'markdown',
      load: async () => ({
        ...database,
        rows: [
          { id: 1, position: 1, values: { '1': 'Beyin' } },
          { id: 2, position: 2, values: { '1': 'Eikwe' } },
        ],
        views: [
          {
            id: 3,
            name: 'v',
            type: 'list' as const,
            position: 1,
            config: { filters: [{ fieldId: 1, op: 'contains' as const, value: 'ei' }] },
          },
        ],
      }),
      members,
    });
    assert.equal(out, '| text |\n| --- |\n| Eikwe |');
  });

  it('escapes HTML cells and says when a database cannot be read', async () => {
    const out = await inlineDatabases({
      content: block,
      format: 'html',
      load: async () => database,
      members,
    });
    assert.match(out, /&lt;img onerror=x&gt;/);
    assert.equal(
      await inlineDatabases({
        content: block,
        format: 'markdown',
        load: async () => null,
        members,
      }),
      UNAVAILABLE,
    );
  });
});

describe('tableToDatabase', () => {
  const schema = new Schema({
    nodes: {
      doc: { content: 'table+' },
      text: {},
      paragraph: { content: 'text*' },
      table: { content: 'row+' },
      row: { content: 'cell+' },
      cell: { content: 'paragraph', attrs: { colspan: { default: 1 }, rowspan: { default: 1 } } },
    },
  });
  const cell = (text: string, colspan = 1) =>
    schema.node('cell', { colspan }, [
      schema.node('paragraph', null, text ? [schema.text(text)] : []),
    ]);
  const table = (...rows: ReturnType<typeof cell>[][]) =>
    schema.node(
      'table',
      null,
      rows.map((cells) => schema.node('row', null, cells)),
    );

  it('takes the header row as column names', () => {
    assert.deepEqual(tableToDatabase(table([cell('Farm'), cell('')], [cell('Beyin'), cell('2')])), {
      fields: [{ name: 'Farm' }, { name: '' }],
      rows: [['Beyin', '2']],
    });
  });

  it('refuses merged cells', () => {
    assert.equal(tableToDatabase(table([cell('Farm', 2)])), null);
  });
});
