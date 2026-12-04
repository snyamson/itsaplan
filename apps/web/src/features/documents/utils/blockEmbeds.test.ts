import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { embeddableBlocks, embeddedContent, inlineBlockEmbeds } from './blockEmbeds';

const text = (type: string, id: string, value: string, attrs = {}) => ({
  type,
  attrs: { blockId: id, ...attrs },
  content: [{ type: 'text', text: value }],
});
const page = {
  type: 'doc',
  content: [
    text('heading', 'h1', 'Checklist', { level: 2 }),
    text('paragraph', 'p1', 'Plot map'),
    text('heading', 'h2', 'Detail', { level: 3 }),
    text('heading', 'h3', 'Next', { level: 2 }),
    { type: 'paragraph', attrs: { blockId: 'empty' } },
    { type: 'paragraph', content: [{ type: 'text', text: 'no id' }] },
  ],
};

describe('embeddedContent', () => {
  it('takes one block, or a heading with its section', () => {
    const ids = (id: string) => embeddedContent(page, id)?.map((node) => node.attrs?.blockId);
    assert.deepEqual(ids('p1'), ['p1']);
    assert.deepEqual(ids('h1'), ['h1', 'p1', 'h2']);
    assert.equal(embeddedContent(page, 'gone'), null);
    assert.equal(embeddedContent(null, 'p1'), null);
  });
});

describe('embeddableBlocks', () => {
  it('lists the blocks that have an id and something to show', () => {
    assert.deepEqual(
      embeddableBlocks(page).map((block) => [block.id, block.text]),
      [
        ['h1', 'Checklist'],
        ['p1', 'Plot map'],
        ['h2', 'Detail'],
        ['h3', 'Next'],
      ],
    );
  });
});

describe('inlineBlockEmbeds', () => {
  const embed = (blockId: string) =>
    `<div data-type="block-embed" data-source-document="5" data-source-block="${blockId}"></div>`;
  const render = (content: { attrs?: Record<string, unknown> }[]) =>
    content.map((node) => node.attrs?.blockId).join(',') + embed('p1');

  it('writes the block an exporter may read, and says when it may not', async () => {
    const out = await inlineBlockEmbeds({
      content: `a\n${embed('p1')}\n${embed('gone')}`,
      load: async () => page,
      render,
      unavailable: 'missing',
    });
    // An embed inside the written block is left out, so nothing repeats without end.
    assert.equal(out, 'a\np1\nmissing');
    assert.equal(
      await inlineBlockEmbeds({
        content: embed('p1'),
        load: async () => null,
        render,
        unavailable: 'missing',
      }),
      'missing',
    );
  });
});
