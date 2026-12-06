import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { app, authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import {
  linkedOwner,
  startFakeEngine,
  useFakeEngine,
  type FakeEngine,
  type RestCall,
} from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const draftRow = (extra: Record<string, unknown> = {}) => ({
  id: 'd1',
  toAddr: 'ama@mail.test',
  ccAddr: null,
  bccAddr: null,
  subject: 'Visit',
  textBody: 'Hello',
  htmlBody: '<p>Hello</p>',
  inReplyTo: 'a@mail.test',
  references: 'root@mail.test a@mail.test',
  threadId: 't1',
  attachments: [{ id: 'a1', filename: 'plan.pdf', type: 'application/pdf', size: 12 }],
  ...extra,
});

// The engine's draft and send routes, as far as these tests need them.
function engineMail(options: { send?: (call: RestCall) => Response | Promise<Response> } = {}) {
  engine.onRest(async (call) => {
    if (call.path === '/api/drafts' && call.method === 'POST') {
      return Response.json({ draft: { id: 'd1', attachments: [] } });
    }
    if (call.path === '/api/drafts/d1' && call.method === 'GET') {
      return Response.json({ draft: draftRow() });
    }
    if (call.path === '/api/drafts/d1') return Response.json({ draft: { id: 'd1' } });
    if (call.path === '/api/send') {
      return options.send ? options.send(call) : Response.json({ messageId: 'sent1' });
    }
    return undefined;
  });
}

const calls = (path: string, method = 'POST') =>
  engine.restCalls.filter((call) => call.path === path && call.method === method);

describe('writing mail', () => {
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

  it('keeps a draft from the address of the mailbox, whatever the request says', async () => {
    const { api } = await linkedOwner();
    engineMail();

    const created = await api.mail.drafts.post({
      to: 'ama@mail.test',
      subject: 'Visit',
      html: '<p>Hello</p>',
      references: ['root@mail.test', 'a@mail.test'],
    });
    expect(created.status).toBe(201);
    expect(created.data).toEqual({ id: 'd1', attachments: [] });
    expect(calls('/api/drafts')[0]!.json).toMatchObject({
      from: 'me@mail.test',
      mailboxId: 'mbx1',
      to: 'ama@mail.test',
      subject: 'Visit',
      html: '<p>Hello</p>',
      references: 'root@mail.test a@mail.test',
    });
    expect(calls('/api/drafts')[0]!.user).toBe('usr_me');

    // A sender or mailbox in the request is dropped, never passed on.
    await api.mail.drafts.post({ from: 'boss@mail.test', mailboxId: 'mbx2' } as never);
    expect(calls('/api/drafts')[1]!.json).toMatchObject({
      from: 'me@mail.test',
      mailboxId: 'mbx1',
    });
  });

  it('reads, changes and discards a draft', async () => {
    const { api } = await linkedOwner();
    engineMail();

    expect((await api.mail.drafts({ draftId: 'd1' }).get()).data).toEqual({
      id: 'd1',
      to: 'ama@mail.test',
      cc: '',
      bcc: '',
      subject: 'Visit',
      html: '<p>Hello</p>',
      text: 'Hello',
      inReplyTo: 'a@mail.test',
      references: ['root@mail.test', 'a@mail.test'],
      threadId: 't1',
      attachments: [{ id: 'a1', name: 'plan.pdf', type: 'application/pdf', size: 12 }],
    });
    await api.mail.drafts({ draftId: 'd1' }).patch({ subject: 'New' });
    expect(calls('/api/drafts/d1', 'PATCH')[0]!.json).toMatchObject({
      subject: 'New',
      mailboxId: 'mbx1',
    });
    expect((await api.mail.drafts({ draftId: 'd1' }).delete()).status).toBe(204);
    expect(calls('/api/drafts/d1', 'DELETE')).toHaveLength(1);
    expect((await api.mail.drafts({ draftId: 'nope' }).get()).status).toBe(404);
  });

  it('adds a file to a draft and refuses one over 25 MB', async () => {
    const { user } = await linkedOwner();
    engine.onRest((call) =>
      call.path === '/api/drafts/d1/attachments'
        ? Response.json({
            attachments: [{ id: 'a2', filename: 'note.txt', type: 'text/plain', size: 2 }],
          })
        : undefined,
    );
    const upload = (bytes: number) => {
      const form = new FormData();
      form.set('file', new File([new Uint8Array(bytes)], 'note.txt', { type: 'text/plain' }));
      return app.handle(
        new Request('http://localhost/mail/drafts/d1/attachments', {
          method: 'POST',
          headers: { cookie: user.cookie, origin: 'http://localhost:3001' },
          body: form,
        }),
      );
    };

    const added = await upload(2);
    expect(added.status).toBe(201);
    expect(await added.json()).toEqual([
      { id: 'a2', name: 'note.txt', type: 'text/plain', size: 2 },
    ]);
    const sent = calls('/api/drafts/d1/attachments')[0]!.form!.get('attachments') as File;
    expect(sent.name).toBe('note.txt');

    expect((await upload(25 * 1024 * 1024 + 1)).status).toBe(413);
    expect(calls('/api/drafts/d1/attachments')).toHaveLength(1);
  });

  it('sends the stored draft, then discards it', async () => {
    const { api } = await linkedOwner();
    engineMail();

    const { data } = await api.mail.send.post({ draftId: 'd1' });
    expect(data).toEqual({ id: 'sent1', scheduled: false });
    expect(calls('/api/send')[0]!.json).toEqual({
      from: 'me@mail.test',
      mailboxId: 'mbx1',
      draftId: 'd1',
      undoSend: true,
      to: 'ama@mail.test',
      subject: 'Visit',
      html: '<p>Hello</p>',
      text: 'Hello',
      inReplyTo: 'a@mail.test',
      references: 'root@mail.test a@mail.test',
      threadId: 't1',
    });
    expect(calls('/api/drafts/d1', 'DELETE')).toHaveLength(1);
  });

  it('holds a send for the undo window the engine reports, and none for a scheduled one', async () => {
    const { api } = await linkedOwner();
    engineMail({
      send: () => Response.json({ messageId: 'sent1', undoSeconds: 15, undoRemainingMs: 14_000 }),
    });
    const { data } = await api.mail.send.post({ draftId: 'd1' });
    expect(data).toEqual({ id: 'sent1', scheduled: false, undoMs: 14_000 });

    engine.restCalls.length = 0;
    const later = new Date(Date.now() + 3_600_000).toISOString();
    await api.mail.send.post({ draftId: 'd1', scheduledAt: later });
    expect(calls('/api/send')[0]!.json).not.toHaveProperty('undoSend');
  });

  it('passes the chosen time on in UTC and refuses a time that has passed', async () => {
    const { api } = await linkedOwner();
    engineMail({ send: () => Response.json({ messageId: 'sent1', scheduled: true }) });
    const later = new Date(Date.now() + 3_600_000);
    const inBerlin = later.toISOString().replace('Z', '+00:00');

    const { data } = await api.mail.send.post({ draftId: 'd1', scheduledAt: inBerlin });
    expect(data).toEqual({ id: 'sent1', scheduled: true });
    expect(calls('/api/send')[0]!.json!.scheduledAt).toBe(later.toISOString());

    engine.restCalls.length = 0;
    for (const scheduledAt of [new Date(Date.now() - 120_000).toISOString(), 'tomorrow']) {
      expect((await api.mail.send.post({ draftId: 'd1', scheduledAt })).status).toBe(400);
    }
    expect(calls('/api/send')).toEqual([]);
  });

  it('asks for a recipient and a subject before sending', async () => {
    const { api } = await linkedOwner();
    for (const missing of [{ toAddr: '' }, { subject: null }]) {
      engine.onRest((call) =>
        call.path === '/api/drafts/d1' ? Response.json({ draft: draftRow(missing) }) : undefined,
      );
      expect((await api.mail.send.post({ draftId: 'd1' })).status).toBe(400);
    }
    expect(calls('/api/send')).toEqual([]);
  });

  it('sends a draft once when Send is pressed twice at the same time', async () => {
    const { api } = await linkedOwner();
    engineMail({
      send: async () => {
        await Bun.sleep(300);
        return Response.json({ messageId: 'sent1' });
      },
    });
    const answers = await Promise.all([
      api.mail.send.post({ draftId: 'd1' }),
      api.mail.send.post({ draftId: 'd1' }),
    ]);
    expect(answers.map((a) => a.status).sort()).toEqual([200, 409]);
    expect(calls('/api/send')).toHaveLength(1);
  });

  it("passes on the engine's refusal and keeps the draft", async () => {
    const { api } = await linkedOwner();
    engineMail({
      send: () => Response.json({ error: 'The domain cannot send yet' }, { status: 424 }),
    });
    const refused = await api.mail.send.post({ draftId: 'd1' });
    expect(refused.status).toBe(409);
    expect(refused.error!.value).toMatchObject({ error: 'The domain cannot send yet' });
    expect(calls('/api/drafts/d1', 'DELETE')).toEqual([]);
  });

  it('says the mail may have gone when the answer never arrives', async () => {
    const { api } = await linkedOwner();
    engineMail({
      send: async () => {
        await Bun.sleep(1_000);
        return Response.json({ messageId: 'late' });
      },
    });
    process.env.MAIL_ENGINE_SEND_TIMEOUT_MS = '100';
    const answer = await api.mail.send.post({ draftId: 'd1' });
    delete process.env.MAIL_ENGINE_SEND_TIMEOUT_MS;
    expect(answer.status).toBe(504);
    expect(JSON.stringify(answer.error!.value)).toContain('may have been sent');
    expect(calls('/api/drafts/d1', 'DELETE')).toEqual([]);
  });

  it('lists scheduled mail, cancels it and sends it now', async () => {
    const { api } = await linkedOwner();
    engine.onRest((call) => {
      if (call.path === '/api/messages') {
        return Response.json({
          messages: [
            {
              id: 's1',
              toAddr: 'ama@mail.test',
              subject: null,
              scheduledAt: '2027-01-01T10:00:00.000Z',
            },
          ],
        });
      }
      if (call.path === '/api/messages/s1/cancel-schedule') return Response.json({ ok: true });
      if (call.path === '/api/messages/s1/send-now') {
        return Response.json({ error: 'This message is already on its way' }, { status: 409 });
      }
      return undefined;
    });

    const { data } = await api.mail.scheduled.get();
    expect(data).toMatchObject([{ id: 's1', to: 'ama@mail.test', subject: '' }]);
    expect(engine.restCalls[0]!.query.get('scheduled')).toBe('true');
    expect(engine.restCalls[0]!.query.get('mailboxId')).toBe('mbx1');

    expect((await api.mail.scheduled({ messageId: 's1' }).cancel.post()).status).toBe(204);
    expect((await api.mail.scheduled({ messageId: 's1' })['send-now'].post()).status).toBe(409);
    expect((await api.mail.scheduled({ messageId: 'nope' }).cancel.post()).status).toBe(404);
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const other = await signUpTestUser();
    const api = authedApi(other.cookie);
    expect((await api.mail.drafts.post({})).status).toBe(403);
    expect((await api.mail.send.post({ draftId: 'd1' })).status).toBe(403);
    expect((await api.mail.scheduled.get()).status).toBe(403);
  });
});
