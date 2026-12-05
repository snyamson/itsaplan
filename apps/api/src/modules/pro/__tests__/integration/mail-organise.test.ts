import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import {
  folder,
  linkedOwner,
  startFakeEngine,
  useFakeEngine,
  type FakeEngine,
} from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const sets = () => engine.jmapCalls.filter((call) => call.name === 'Email/set').map((c) => c.args);

describe('organising mail', () => {
  beforeAll(() => {
    engine = startFakeEngine();
    restore = useFakeEngine(engine);
  });
  afterAll(() => {
    restore();
    engine.stop();
  });
  beforeEach(async () => {
    await resetDb();
    engine.reset();
    engine.onJmap({
      'Email/set': (args) => ({
        updated: Object.fromEntries(
          Object.keys((args.update as object | undefined) ?? {}).map((id) => [id, null]),
        ),
        destroyed: args.destroy ?? [],
      }),
    });
  });

  it('marks and stars through keywords', async () => {
    const { api } = await linkedOwner();
    const cases = [
      ['read', { 'keywords/$seen': true }],
      ['unread', { 'keywords/$seen': null }],
      ['star', { 'keywords/$flagged': true }],
      ['unstar', { 'keywords/$flagged': null }],
    ] as const;
    for (const [action, patch] of cases) {
      engine.jmapCalls.length = 0;
      const { data } = await api.mail.messages.actions.post({ ids: ['m1', 'm2'], action });
      expect(data).toEqual({ done: ['m1', 'm2'], failed: [] });
      expect(sets()).toEqual([{ accountId: 'usr_me', update: { m1: patch, m2: patch } }]);
    }
  });

  it('moves to the folder of a role or to a chosen folder', async () => {
    const { api } = await linkedOwner();
    const cases = [
      ['archive', undefined, folder('archive')],
      ['trash', undefined, folder('trash')],
      ['junk', undefined, folder('junk')],
      ['inbox', undefined, folder('inbox')],
      ['move', 'mbx1~f~p1', 'mbx1~f~p1'],
    ] as const;
    for (const [action, chosen, target] of cases) {
      engine.jmapCalls.length = 0;
      await api.mail.messages.actions.post({ ids: ['m1'], action, folder: chosen });
      expect(sets()).toEqual([
        { accountId: 'usr_me', update: { m1: { mailboxIds: { [target]: true } } } },
      ]);
    }
  });

  it('names the messages the engine did not change', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Email/set': () => ({ updated: { m1: null }, notUpdated: { m2: { type: 'notFound' } } }),
    });
    const { data } = await api.mail.messages.actions.post({
      ids: ['m1', 'm2', 'm3'],
      action: 'read',
    });
    expect(data).toEqual({ done: ['m1'], failed: ['m2', 'm3'] });
  });

  it('deletes for good only what is already in Trash', async () => {
    const { api } = await linkedOwner();
    let place = folder('inbox');
    engine.onJmap({
      'Email/get': () => ({ list: [{ id: 'm1', mailboxIds: { [place]: true } }] }),
      'Email/set': () => ({ destroyed: ['m1'] }),
    });

    expect((await api.mail.messages.actions.post({ ids: ['m1'], action: 'delete' })).status).toBe(
      409,
    );
    expect(sets()).toEqual([]);

    place = folder('trash');
    const { data } = await api.mail.messages.actions.post({ ids: ['m1'], action: 'delete' });
    expect(data).toEqual({ done: ['m1'], failed: [] });
    expect(sets()).toEqual([{ accountId: 'usr_me', destroy: ['m1'] }]);
  });

  it('refuses a move without a folder, no ids and too many ids', async () => {
    const { api } = await linkedOwner();
    const post = api.mail.messages.actions.post;
    expect((await post({ ids: ['m1'], action: 'move' })).status).toBe(400);
    expect((await post({ ids: [], action: 'read' })).status).toBe(400);
    expect(
      (await post({ ids: Array.from({ length: 101 }, (_, i) => `m${i}`), action: 'read' })).status,
    ).toBe(400);
    expect(sets()).toEqual([]);
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const other = await signUpTestUser();
    const api = authedApi(other.cookie);
    expect((await api.mail.messages.actions.post({ ids: ['m1'], action: 'read' })).status).toBe(
      403,
    );
  });
});
