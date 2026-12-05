import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { auth } from '@repo/auth';
import { db } from '@repo/db';
import { user as userTable } from '@repo/db/schema';
import { mailLink } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { api as anonymous, apiKeyApi, authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

const SECRET = 'b'.repeat(40);
const ENV = ['MAIL_ENGINE_URL', 'MAIL_BRIDGE_SECRET', 'MAIL_ENGINE_TIMEOUT_MS'] as const;
const before = Object.fromEntries(ENV.map((name) => [name, process.env[name]]));

// Stands in for the mail engine: the address lookup and Mailbox/get, behind the bridge secret.
const seen: { path: string; user: string | null }[] = [];
let silent = false;
// What the fake answers instead of its normal reply, to stand for a different service.
let broken: (() => Response) | null = null;
let engine: ReturnType<typeof Bun.serve>;

const people: Record<string, string> = { 'me@mail.test': 'usr_me', 'other@mail.test': 'usr_other' };

async function answer(request: Request): Promise<Response> {
  const url = new URL(request.url);
  seen.push({ path: url.pathname, user: request.headers.get('x-bridge-user') });
  if (silent) await Bun.sleep(1_000);
  if (broken) return broken();
  if (request.headers.get('authorization') !== `Bridge ${SECRET}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (url.pathname === '/api/bridge/user') {
    const email = url.searchParams.get('email')!.toLowerCase();
    return people[email]
      ? Response.json({ id: people[email], email })
      : Response.json({ error: 'Not found' }, { status: 404 });
  }
  if (url.pathname === '/jmap/api') {
    const body = (await request.json()) as {
      methodCalls: [string, { accountId: string }, string][];
    };
    const [, args, callId] = body.methodCalls[0]!;
    const list = [
      { id: 'mbx', name: 'me@mail.test', parentId: null, role: null },
      {
        id: 'mbx_in',
        name: 'Inbox',
        parentId: 'mbx',
        role: 'inbox',
        unreadEmails: 2,
        totalEmails: 9,
      },
      {
        id: 'mbx_x',
        name: 'Projects',
        parentId: 'mbx',
        role: null,
        unreadEmails: 0,
        totalEmails: 4,
      },
    ];
    return Response.json({
      methodResponses: [['Mailbox/get', { accountId: args.accountId, list }, callId]],
    });
  }
  return new Response('Not found', { status: 404 });
}

function configure(url = `http://localhost:${engine.port}`) {
  process.env.MAIL_ENGINE_URL = url;
  process.env.MAIL_BRIDGE_SECRET = SECRET;
}

async function signedIn() {
  const user = await signUpTestUser();
  return { user, api: authedApi(user.cookie) };
}

describe('mail connection', () => {
  beforeAll(() => {
    engine = Bun.serve({ port: 0, fetch: answer });
  });
  afterAll(() => {
    engine.stop(true);
    for (const name of ENV) {
      if (before[name] === undefined) delete process.env[name];
      else process.env[name] = before[name];
    }
  });
  beforeEach(async () => {
    await resetDb();
    seen.length = 0;
    silent = false;
    broken = null;
    configure();
  });
  afterEach(() => {
    delete process.env.MAIL_ENGINE_TIMEOUT_MS;
  });

  it('is off until the address and a long enough secret are set', async () => {
    const { api } = await signedIn();
    delete process.env.MAIL_ENGINE_URL;
    expect((await api.mail.status.get()).data).toEqual({
      configured: false,
      linked: null,
      reachable: false,
    });
    configure();
    process.env.MAIL_BRIDGE_SECRET = 'short';
    expect((await api.mail.status.get()).data!.configured).toBe(false);
    expect((await api.mail.link.post({ email: 'me@mail.test' })).status).toBe(404);
    expect(seen).toEqual([]);
  });

  it('links the owner to a mailbox and lists its folders', async () => {
    const owner = await signedIn();
    const linked = await owner.api.mail.link.post({ email: 'Me@Mail.test' });
    expect(linked.status).toBe(201);
    expect(linked.data).toEqual({ email: 'me@mail.test' });
    expect((await owner.api.mail.status.get()).data).toEqual({
      configured: true,
      linked: { email: 'me@mail.test' },
      reachable: true,
    });

    const folders = await owner.api.mail.folders.get();
    expect(folders.data!.folders).toEqual([
      { id: 'mbx_in', name: 'Inbox', role: 'inbox', unread: 2, total: 9 },
      { id: 'mbx_x', name: 'Projects', role: null, unread: 0, total: 4 },
    ]);
    // The member named to the engine comes from the link, never from the request.
    expect(seen.filter((call) => call.path === '/jmap/api').map((call) => call.user)).toEqual([
      'usr_me',
    ]);

    expect((await owner.api.mail.link.delete()).status).toBe(204);
    expect((await owner.api.mail.folders.get()).status).toBe(404);
  });

  it('answers 404 for an address the mail service does not know', async () => {
    const { api } = await signedIn();
    expect((await api.mail.link.post({ email: 'nobody@mail.test' })).status).toBe(404);
  });

  it('refuses a mailbox another member already has', async () => {
    const owner = await signedIn();
    const other = await signedIn();
    // Only the owner links today, so the other link is a state the API cannot make.
    await db
      .insert(mailLink)
      .values({ userId: other.user.userId, engineUserId: 'usr_me', engineEmail: 'me@mail.test' });

    expect((await owner.api.mail.link.post({ email: 'me@mail.test' })).status).toBe(409);
    expect((await owner.api.mail.status.get()).data!.linked).toBeNull();
  });

  it('gives another member nothing, and only the owner may link', async () => {
    const owner = await signedIn();
    const other = await signedIn();
    await owner.api.mail.link.post({ email: 'me@mail.test' });

    expect((await other.api.mail.status.get()).status).toBe(403);
    expect((await other.api.mail.folders.get()).status).toBe(403);
    expect((await other.api.mail.link.delete()).status).toBe(403);
    expect((await other.api.mail.link.post({ email: 'other@mail.test' })).status).toBe(403);
    expect((await anonymous.mail.folders.get()).status).toBe(401);
  });

  it('stops answering once the person is no longer the instance owner', async () => {
    const owner = await signedIn();
    await owner.api.mail.link.post({ email: 'me@mail.test' });
    // No route changes the instance role, so the row is written directly.
    await db.update(userTable).set({ role: 'user' }).where(eq(userTable.id, owner.user.userId));

    expect((await owner.api.mail.folders.get()).status).toBe(403);
    expect((await owner.api.mail.status.get()).status).toBe(403);
  });

  it('tells a service without the bridge apart from an unknown address', async () => {
    const { api } = await signedIn();
    for (const reply of [
      () => new Response('<h1>Not found</h1>', { status: 404 }),
      () => new Response('not json', { status: 200 }),
      () => Response.json({ email: 'me@mail.test' }),
      () => Response.json({ error: 'Too many requests' }, { status: 429 }),
    ]) {
      broken = reply;
      expect((await api.mail.link.post({ email: 'me@mail.test' })).status).toBe(502);
    }
    broken = null;
    await api.mail.link.post({ email: 'me@mail.test' });
    broken = () => Response.json({ methodResponses: [['Mailbox/get', {}, '0']] });
    expect((await api.mail.folders.get()).status).toBe(502);
  });

  it('keeps the default time limit when the setting is not a positive number', async () => {
    const { api } = await signedIn();
    process.env.MAIL_ENGINE_TIMEOUT_MS = '-5';
    expect((await api.mail.link.post({ email: 'me@mail.test' })).status).toBe(201);
  });

  it('is open to a signed-in browser only, never to an API key', async () => {
    const { user, api } = await signedIn();
    await api.mail.link.post({ email: 'me@mail.test' });
    const created = await auth.api.createApiKey({ body: { userId: user.userId, name: 'ci' } });
    const withKey = apiKeyApi(created.key);
    expect((await withKey.me.get()).status).toBe(200);

    expect((await withKey.mail.status.get()).status).toBe(403);
    expect((await withKey.mail.folders.get()).status).toBe(403);
    expect((await withKey.mail.link.post({ email: 'me@mail.test' })).status).toBe(403);
    expect((await withKey.mail.link.delete()).status).toBe(403);
  });

  it('says so with 502 when the mail service is down or does not answer', async () => {
    const { api } = await signedIn();
    await api.mail.link.post({ email: 'me@mail.test' });

    silent = true;
    process.env.MAIL_ENGINE_TIMEOUT_MS = '100';
    expect((await api.mail.folders.get()).status).toBe(502);

    silent = false;
    configure('http://127.0.0.1:1');
    expect((await api.mail.folders.get()).status).toBe(502);
    expect((await api.mail.status.get()).data).toEqual({
      configured: true,
      linked: { email: 'me@mail.test' },
      reachable: false,
    });
  });

  it('says so with 502 when the mail service refuses the secret', async () => {
    const { api } = await signedIn();
    await api.mail.link.post({ email: 'me@mail.test' });
    process.env.MAIL_BRIDGE_SECRET = 'c'.repeat(40);
    expect((await api.mail.folders.get()).status).toBe(502);
  });
});
