import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { app, authedApi } from '#tests/helpers/app';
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

const email = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  threadId: `t_${id}`,
  from: [{ name: 'Ama', email: 'ama@mail.test' }],
  to: [{ name: null, email: 'me@mail.test' }],
  subject: `Subject ${id}`,
  preview: 'Hello there',
  receivedAt: '2026-12-05T09:14:00.000Z',
  keywords: {},
  hasAttachment: false,
  mailboxIds: { [folder('inbox')]: true },
  ...extra,
});

const full = (id: string) =>
  email(id, {
    threadId: 't1',
    keywords: { $seen: true, $flagged: true },
    cc: [{ name: null, email: 'cc@mail.test' }],
    bcc: null,
    replyTo: null,
    messageId: [`${id}@mail.test`],
    references: ['first@mail.test'],
    htmlBody: [{ partId: '2', type: 'text/html' }],
    textBody: [{ partId: '1', type: 'text/plain' }],
    bodyValues: { '1': { value: 'plain' }, '2': { value: '<p>html</p>' } },
    attachments: [
      { blobId: 'att~a1', name: 'plan.pdf', type: 'application/pdf', size: 12, cid: null },
      { blobId: 'att~a2', name: null, type: 'image/png', size: 5, cid: 'logo@x' },
    ],
  });

describe('reading mail', () => {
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
  });

  it('lists the folders of the address, without the entry for the whole mailbox', async () => {
    const { api } = await linkedOwner();
    const { data } = await api.mail.folders.get();
    expect(data!.address).toBe('me@mail.test');
    expect(data!.name).toBe('Me');
    expect(data!.folders.map((f) => f.role ?? f.name)).toEqual([
      'inbox',
      'sent',
      'drafts',
      'archive',
      'junk',
      'trash',
      'Projects',
    ]);
    expect(data!.folders[0]).toEqual({
      id: folder('inbox'),
      name: 'Inbox',
      role: 'inbox',
      unread: 1,
      total: 1,
    });
  });

  it('lists a folder newest first, a page at a time', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Email/query': () => ({ ids: ['m1', 'm2'], position: 0, total: 61 }),
      'Email/get': () => ({
        list: [
          email('m2', { keywords: { $seen: true }, from: null, hasAttachment: true }),
          email('m1'),
        ],
      }),
    });

    const { data } = await api.mail.messages.get({ query: { folder: folder('inbox') } });
    expect(data!.nextCursor).toBe('2');
    // The engine answers in any order; the query's order is the one shown.
    expect(data!.items.map((item) => item.id)).toEqual(['m1', 'm2']);
    expect(data!.items[0]).toMatchObject({
      threadId: 't_m1',
      from: { name: 'Ama', email: 'ama@mail.test' },
      subject: 'Subject m1',
      preview: 'Hello there',
      unread: true,
      starred: false,
      hasAttachment: false,
    });
    expect(data!.items[1]).toMatchObject({ from: null, unread: false, hasAttachment: true });

    const query = engine.jmapCalls.find((call) => call.name === 'Email/query')!.args;
    expect(query).toMatchObject({
      accountId: 'usr_me',
      filter: { inMailbox: folder('inbox') },
      sort: [{ property: 'receivedAt', isAscending: false }],
      collapseThreads: true,
      position: 0,
      limit: 50,
      calculateTotal: true,
    });
    const get = engine.jmapCalls.find((call) => call.name === 'Email/get')!.args;
    expect(get['#ids']).toEqual({ resultOf: '0', name: 'Email/query', path: '/ids' });
  });

  it('lists the starred messages of the whole mailbox as a folder', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Email/query': () => ({ ids: ['m1'], position: 0, total: 1 }),
      'Email/get': () => ({ list: [email('m1', { keywords: { $flagged: true } })] }),
    });
    const { data } = await api.mail.messages.get({ query: { folder: 'starred' } });
    expect(data!.items.map((item) => item.id)).toEqual(['m1']);
    const query = engine.jmapCalls.find((call) => call.name === 'Email/query')!.args;
    expect(query.filter).toEqual({ hasKeyword: '$flagged' });
  });

  it('searches the whole mailbox and continues from the cursor', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Email/query': () => ({ ids: ['m9'], position: 50, total: 51 }),
      'Email/get': () => ({ list: [email('m9')] }),
    });

    const { data } = await api.mail.messages.get({
      query: { folder: folder('inbox'), q: 'visit', cursor: '50' },
    });
    expect(data!.nextCursor).toBeNull();
    const query = engine.jmapCalls.find((call) => call.name === 'Email/query')!.args;
    expect(query).toMatchObject({ filter: { text: 'visit' }, position: 50 });
  });

  it('answers 404 for a folder that is not yours, and 400 for a malformed one', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Email/query': () => ['error', { type: 'invalidArguments' }],
      'Email/get': () => ['error', { type: 'invalidResultReference' }],
    });
    expect((await api.mail.messages.get({ query: { folder: 'other~inbox' } })).status).toBe(404);
    expect((await api.mail.messages.get({ query: { folder: '../etc' } })).status).toBe(400);
  });

  it('opens a conversation, oldest first, with bodies and attachments', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Thread/get': () => ({ list: [{ id: 't1', emailIds: ['m1', 'm2'] }], notFound: [] }),
      'Email/get': () => ({ list: [full('m2'), full('m1')] }),
    });

    const { data } = await api.mail.threads({ threadId: 't1' }).get();
    expect(data!.messages.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(data!.messages[0]).toMatchObject({
      html: '<p>html</p>',
      text: 'plain',
      unread: false,
      starred: true,
      folder: folder('inbox'),
      cc: [{ name: null, email: 'cc@mail.test' }],
      bcc: [],
      messageId: 'm1@mail.test',
      references: ['first@mail.test'],
      attachments: [
        { blobId: 'att~a1', name: 'plan.pdf', type: 'application/pdf', size: 12, inlineCid: null },
        { blobId: 'att~a2', name: 'attachment', type: 'image/png', size: 5, inlineCid: 'logo@x' },
      ],
    });
  });

  it('gives only the body kinds a message has', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Thread/get': () => ({ list: [{ id: 't1', emailIds: ['m1'] }], notFound: [] }),
      'Email/get': () => ({
        list: [
          {
            ...full('m1'),
            htmlBody: [{ partId: '1', type: 'text/plain' }],
            textBody: [{ partId: '1', type: 'text/plain' }],
          },
        ],
      }),
    });
    const { data } = await api.mail.threads({ threadId: 't1' }).get();
    expect(data!.messages[0]).toMatchObject({ html: null, text: 'plain' });
  });

  it('answers 404 for a conversation that does not exist', async () => {
    const { api } = await linkedOwner();
    engine.onJmap({
      'Thread/get': () => ({ list: [], notFound: ['nope'] }),
      'Email/get': () => ({ list: [] }),
    });
    expect((await api.mail.threads({ threadId: 'nope' }).get()).status).toBe(404);
  });

  it('serves an attachment only as a download that cannot run', async () => {
    const { user } = await linkedOwner();
    engine.onRest((call) =>
      call.path === '/jmap/download/usr_me/att~a1/page.html'
        ? new Response('<script>alert(1)</script>', { headers: { 'content-type': 'text/html' } })
        : undefined,
    );
    const get = (path: string) =>
      app.handle(
        new Request(`http://localhost/mail/attachments/${path}`, {
          headers: { cookie: user.cookie },
        }),
      );

    const response = await get('att~a1?name=page.html');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toBe(
      "attachment; filename*=UTF-8''page.html",
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
    expect(await response.text()).toBe('<script>alert(1)</script>');

    expect((await get('att~missing?name=x')).status).toBe(404);
    // Only stored attachments: not a message's raw source, not an upload of the engine's.
    expect((await get('msg~m1?name=x')).status).toBe(400);
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const other = await signUpTestUser();
    const api = authedApi(other.cookie);
    expect((await api.mail.messages.get({ query: {} })).status).toBe(403);
    expect((await api.mail.threads({ threadId: 't1' }).get()).status).toBe(403);
  });
});
