import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { linkedOwner, startFakeEngine, useFakeEngine, type FakeEngine } from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const row = (extra: Record<string, unknown> = {}) => ({
  id: 'rule_1',
  matchField: 'title',
  matchOperator: 'contains',
  matchValue: 'invoice',
  action: 'store',
  folderId: 'p1',
  forwardTo: null,
  keepCopy: false,
  priority: 2,
  ...extra,
});

function engineRules() {
  engine.onRest((call) => {
    if (call.path === '/api/routing-rules' && call.method === 'GET') {
      return Response.json({ rules: [row()] });
    }
    if (call.path === '/api/routing-rules' && call.method === 'POST') {
      return Response.json({ id: 'rule_2' });
    }
    if (call.path === '/api/routing-rules/rule_1') return Response.json({ ok: true });
    if (call.path === '/api/folders' && call.method === 'POST') {
      return call.json!.name === 'Projects'
        ? Response.json({ error: 'Folder already exists' }, { status: 409 })
        : Response.json({ id: 'p2', name: call.json!.name });
    }
    return undefined;
  });
}

const posted = (method = 'POST') =>
  engine.restCalls.filter((call) => call.method === method).map((call) => call.json);

const rule = {
  field: 'sender' as const,
  operator: 'exact' as const,
  value: 'ama@mail.test',
  action: 'move' as const,
  folder: 'mbx1~f~p1',
  priority: 0,
};

describe('mail rules and folders', () => {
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
    engineRules();
  });

  it('lists the rules of the mailbox in the words of the screen', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.rules.get()).data).toEqual([
      {
        id: 'rule_1',
        field: 'subject',
        operator: 'contains',
        value: 'invoice',
        action: 'move',
        folder: 'mbx1~f~p1',
        forwardTo: null,
        keepCopy: false,
        priority: 2,
      },
    ]);
    expect(engine.restCalls[0]!.query.get('mailboxId')).toBe('mbx1');
  });

  it('translates fields and actions for the engine, for the linked mailbox only', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.rules.post(rule)).status).toBe(201);
    await api.mail.rules.post({ ...rule, field: 'body', action: 'spam', folder: undefined });
    await api.mail.rules.post({
      ...rule,
      field: 'subject',
      action: 'forward',
      folder: undefined,
      forwardTo: 'kofi@mail.test',
      keepCopy: true,
      mailboxId: 'mbx2',
    } as never);

    expect(posted()).toEqual([
      {
        mailboxId: 'mbx1',
        matchField: 'email',
        matchOperator: 'exact',
        matchValue: 'ama@mail.test',
        destination: 'folder:p1',
        priority: 0,
      },
      expect.objectContaining({ matchField: 'content', destination: 'spam' }),
      expect.objectContaining({
        mailboxId: 'mbx1',
        matchField: 'title',
        destination: 'forward',
        forwardTo: 'kofi@mail.test',
        keepCopy: true,
      }),
    ]);
  });

  it('refuses a rule that could not work', async () => {
    const { api } = await linkedOwner();
    const post = api.mail.rules.post;
    // A move without a folder, a folder of another mailbox, a forward without an address,
    // a forward matching the body, and an empty value.
    expect((await post({ ...rule, folder: undefined })).status).toBe(400);
    expect((await post({ ...rule, folder: 'mbx2~f~p9' })).status).toBe(404);
    expect((await post({ ...rule, action: 'forward', folder: undefined })).status).toBe(400);
    expect(
      (
        await post({
          ...rule,
          field: 'body',
          action: 'forward',
          folder: undefined,
          forwardTo: 'kofi@mail.test',
        })
      ).status,
    ).toBe(400);
    expect((await post({ ...rule, value: '' })).status).toBe(400);
    expect(posted()).toEqual([]);
  });

  it('changes and removes only a rule this mailbox has', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.rules({ ruleId: 'rule_1' }).patch(rule)).status).toBe(200);
    expect((await api.mail.rules({ ruleId: 'rule_1' }).delete()).status).toBe(204);
    expect((await api.mail.rules({ ruleId: 'rule_9' }).patch(rule)).status).toBe(404);
    expect((await api.mail.rules({ ruleId: 'rule_9' }).delete()).status).toBe(404);
    expect(engine.restCalls.filter((call) => call.path.endsWith('rule_9'))).toEqual([]);
  });

  it('adds a folder and passes on that the name is taken', async () => {
    const { api } = await linkedOwner();
    const created = await api.mail.folders.post({ name: 'Receipts' });
    expect(created.status).toBe(201);
    expect(created.data).toEqual({ id: 'mbx1~f~p2', name: 'Receipts' });
    expect((await api.mail.folders.post({ name: 'Projects' })).status).toBe(409);
    expect((await api.mail.folders.post({ name: '' })).status).toBe(400);
    expect((await api.mail.folders.post({ name: 'x'.repeat(81) })).status).toBe(400);
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const other = await signUpTestUser();
    const api = authedApi(other.cookie);
    expect((await api.mail.rules.get()).status).toBe(403);
    expect((await api.mail.rules.post(rule)).status).toBe(403);
    expect((await api.mail.folders.post({ name: 'x' })).status).toBe(403);
  });
});
