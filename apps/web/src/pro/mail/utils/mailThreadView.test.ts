import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { arrangeThread } from './mailThreadView';

const msg = (id: string, extra: { unread?: boolean; draft?: boolean } = {}) => ({
  id,
  unread: false,
  draft: false,
  ...extra,
});

const shape = (items: ReturnType<typeof arrangeThread<ReturnType<typeof msg>>>['items']) =>
  items.map((item) =>
    item.type === 'group' ? `[${item.hidden.map((m) => m.id).join('')}]` : item.message.id,
  );

describe('arranging a conversation to read', () => {
  it('shows a short conversation message by message', () => {
    const { items } = arrangeThread([msg('a'), msg('b'), msg('c'), msg('d')]);
    assert.deepEqual(shape(items), ['a', 'b', 'c', 'd']);
  });

  it('folds the middle of a long one into a single group, keeping the first and the latest', () => {
    const { items } = arrangeThread(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => msg(id)));
    assert.deepEqual(shape(items), ['a', '[bcde]', 'f']);
  });

  it('keeps unread messages in view, and does not make a group of one', () => {
    const { items } = arrangeThread([
      msg('a'),
      msg('b'),
      msg('c', { unread: true }),
      msg('d'),
      msg('e'),
      msg('f'),
    ]);
    assert.deepEqual(shape(items), ['a', '[b]'.replace('[b]', 'b'), 'c', '[de]', 'f']);
  });

  it('takes drafts out of the conversation, to be offered at its end', () => {
    const { items, drafts } = arrangeThread([msg('a'), msg('d', { draft: true }), msg('b')]);
    assert.deepEqual(shape(items), ['a', 'b']);
    assert.deepEqual(
      drafts.map((draft) => draft.id),
      ['d'],
    );
  });
});
