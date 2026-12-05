import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mailNav } from './mailNav';

const inbox = { id: 'i', name: 'Inbox', role: 'inbox', unread: 3, total: 9 };

describe('the Mail entry in the sidebar', () => {
  it('is for the instance owner, where mail is set up', () => {
    assert.equal(mailNav('user', true, [inbox]), null);
    assert.equal(mailNav(undefined, true, [inbox]), null);
    assert.equal(mailNav('god', false, undefined), null);
    assert.equal(mailNav('god', undefined, undefined), null);
  });

  it('counts what is unread in the inbox', () => {
    assert.deepEqual(mailNav('god', true, [{ ...inbox, role: 'junk', unread: 8 }, inbox]), {
      unread: 3,
    });
    assert.deepEqual(mailNav('god', true, undefined), { unread: 0 });
  });
});
