import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MailDraftSaver } from './mailDraftSaver';

function fake() {
  const calls: string[] = [];
  let failCreate = 0;
  const saver = new MailDraftSaver<{ text: string }>({
    create: async ({ text }) => {
      await Promise.resolve();
      if (failCreate-- > 0) throw new Error('offline');
      calls.push(`create ${text}`);
      return 'd1';
    },
    update: async (id, { text }) => void calls.push(`update ${id} ${text}`),
    remove: async (id) => void calls.push(`remove ${id}`),
  });
  return { saver, calls, failNext: () => (failCreate = 1) };
}

describe('saving a draft', () => {
  it('creates once, however fast the saves come, and keeps their order', async () => {
    const { saver, calls } = fake();
    await Promise.all([saver.save({ text: 'a' }), saver.save({ text: 'b' })]);
    assert.equal(await saver.save({ text: 'c' }), 'd1');
    assert.deepEqual(calls, ['create a', 'update d1 b', 'update d1 c']);
  });

  it('tries again after a failed save', async () => {
    const { saver, calls, failNext } = fake();
    failNext();
    await assert.rejects(saver.save({ text: 'a' }), /offline/);
    await saver.save({ text: 'b' });
    assert.deepEqual(calls, ['create b']);
  });

  it('carries on with a draft that already exists, and removes it once', async () => {
    const { saver, calls } = fake();
    saver.id = 'd7';
    void saver.save({ text: 'a' });
    await saver.discard();
    await saver.discard();
    assert.deepEqual(calls, ['update d7 a', 'remove d7']);
  });
});
