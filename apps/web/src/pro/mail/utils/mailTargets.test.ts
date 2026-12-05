import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mailTargets } from './mailTargets';

const m = (id: string, folder: string, draft = false) => ({ id, folder, draft });

describe('what an action on a conversation touches', () => {
  const thread = [m('1', 'inbox'), m('2', 'sent'), m('3', 'drafts', true), m('4', 'inbox')];

  it('is the messages of the open folder', () => {
    assert.deepEqual(mailTargets(thread, 'inbox'), ['1', '4']);
  });

  it('is everything but drafts when found by a search', () => {
    assert.deepEqual(mailTargets(thread, null), ['1', '2', '4']);
  });
});
