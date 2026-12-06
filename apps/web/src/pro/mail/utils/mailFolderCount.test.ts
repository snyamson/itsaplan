import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { folderCount } from './mailFolders';

const folder = (role: string | null, unread: number, total: number) => ({
  id: role ?? 'own',
  name: role ?? 'own',
  role,
  unread,
  total,
});

describe('the number beside a folder', () => {
  it('is what is unread, and for Drafts what is waiting to be finished', () => {
    assert.equal(folderCount(folder('inbox', 4, 90)), 4);
    assert.equal(folderCount(folder('trash', 8, 20)), 8);
    assert.equal(folderCount(folder('junk', 0, 5)), 0);
    assert.equal(folderCount(folder(null, 2, 7)), 2);
    assert.equal(folderCount(folder('drafts', 0, 3)), 3);
  });
});
