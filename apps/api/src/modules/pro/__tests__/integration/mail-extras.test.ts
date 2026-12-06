import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { linkedOwner, startFakeEngine, useFakeEngine, type FakeEngine } from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const wire = (value: unknown) => JSON.parse(JSON.stringify(value));
const later = () => new Date(Date.now() + 3_600_000).toISOString();

function engineExtras() {
  engine.onRest((call) => {
    const { method, path } = call;
    if (method === 'GET' && path === '/api/messages' && call.query.get('snoozed') === 'true') {
      return Response.json({
        messages: [
          {
            id: 'm1',
            threadId: 't1',
            fromAddr: 'Ama <ama@mail.test>',
            subject: 'Later',
            snippet: 'See you',
            snoozedUntil: '2027-01-01T08:00:00.000Z',
          },
        ],
      });
    }
    const snooze = /^\/api\/messages\/([^/]+)\/snooze$/.exec(path);
    if (snooze) {
      return snooze[1] === 'sent1'
        ? Response.json({ error: 'Message not found' }, { status: 404 })
        : Response.json({ ok: true });
    }
    if (method === 'GET' && path === '/api/follow-ups') {
      return Response.json({
        followUps: [
          {
            id: 'f1',
            messageId: 'm9',
            subject: 'Quote',
            toAddr: 'kofi@mail.test',
            sentAt: '2026-12-01T10:00:00.000Z',
            dueAt: '2026-12-04T10:00:00.000Z',
          },
        ],
      });
    }
    if (method === 'PATCH' && path === '/api/follow-ups/f1') return Response.json({ ok: true });
    if (path === '/api/follow-ups/zzz')
      return Response.json({ error: 'Reminder not found' }, { status: 404 });
    if (method === 'GET' && path === '/api/templates') {
      return Response.json({
        templates: [
          { id: 't1', subject: 'Thanks', htmlBody: null, textBody: 'Thank you.' },
          {
            id: 't2',
            subject: 'Old',
            htmlBody: '<p>Hi,</p><p>Bye &amp; thanks</p>',
            textBody: null,
          },
        ],
      });
    }
    if (method === 'POST' && path === '/api/templates') {
      return Response.json({ template: { id: 't3', subject: call.json!.title } }, { status: 201 });
    }
    if (method === 'DELETE' && path === '/api/templates/t1') return Response.json({ ok: true });
    if (method === 'DELETE' && path.startsWith('/api/templates/')) {
      return Response.json({ error: 'Template not found' }, { status: 404 });
    }
    if (method === 'GET' && path === '/api/drafts/d1') {
      return Response.json({
        draft: { id: 'd1', toAddr: 'ama@mail.test', subject: 'S', textBody: 'x' },
      });
    }
    if (method === 'POST' && path === '/api/send') return Response.json({ messageId: 'sent9' });
    if (path.startsWith('/api/drafts/')) return Response.json({ ok: true });
    return undefined;
  });
}

const sent = (method: string, pattern: RegExp) =>
  engine.restCalls.filter((call) => call.method === method && pattern.test(call.path));

describe('snooze, reminders and saved replies', () => {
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
    engineExtras();
  });

  it('snoozes the messages named, says which could not be, and refuses a time that has passed', async () => {
    const { api } = await linkedOwner();
    const until = later();
    const res = await api.mail.snooze.post({ ids: ['m1', 'sent1'], until });
    expect(res.data).toEqual({ done: ['m1'], failed: ['sent1'] });
    expect(sent('POST', /\/snooze$/).map((call) => call.json)).toEqual([
      { snoozedUntil: until },
      { snoozedUntil: until },
    ]);
    const past = new Date(Date.now() - 60_000).toISOString();
    expect((await api.mail.snooze.post({ ids: ['m1'], until: past })).status).toBe(400);
    expect((await api.mail.snooze.post({ ids: ['m1'], until: 'soon' })).status).toBe(400);
    expect((await api.mail.snooze.post({ ids: [], until })).status).toBe(400);
  });

  it('brings snoozed mail back and lists what is snoozed', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.unsnooze.post({ ids: ['m1'] })).data).toEqual({
      done: ['m1'],
      failed: [],
    });
    expect(sent('DELETE', /\/api\/messages\/m1\/snooze$/)).toHaveLength(1);
    const list = await api.mail.snoozed.get();
    expect(wire(list.data)).toEqual([
      {
        id: 'm1',
        threadId: 't1',
        from: 'Ama <ama@mail.test>',
        subject: 'Later',
        preview: 'See you',
        until: '2027-01-01T08:00:00.000Z',
      },
    ]);
    expect(engine.restCalls.at(-1)!.query.get('mailboxId')).toBe('mbx1');
  });

  it('asks for a reminder when sending, and only for a delay the engine accepts', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.send.post({ draftId: 'd1', followUpDays: 3 })).status).toBe(200);
    expect(sent('POST', /^\/api\/send$/)[0]!.json).toMatchObject({ followUpDays: 3 });
    expect((await api.mail.send.post({ draftId: 'd1' })).status).toBe(200);
    expect(sent('POST', /^\/api\/send$/)[1]!.json).not.toHaveProperty('followUpDays');
    expect((await api.mail.send.post({ draftId: 'd1', followUpDays: 31 })).status).toBe(400);
    expect((await api.mail.send.post({ draftId: 'd1', followUpDays: 0 })).status).toBe(400);
  });

  it('lists the replies you are waiting for, and dismisses or postpones one', async () => {
    const { api } = await linkedOwner();
    expect(wire((await api.mail['follow-ups'].get()).data)).toEqual([
      {
        id: 'f1',
        messageId: 'm9',
        subject: 'Quote',
        to: 'kofi@mail.test',
        sentAt: '2026-12-01T10:00:00.000Z',
        dueAt: '2026-12-04T10:00:00.000Z',
      },
    ]);
    const one = api.mail['follow-ups']({ followUpId: 'f1' });
    expect((await one.post({ action: 'dismiss' })).status).toBe(200);
    expect((await one.post({ action: 'snooze', days: 3 })).status).toBe(200);
    expect(sent('PATCH', /f1$/).map((call) => call.json)).toEqual([
      { action: 'dismiss' },
      { action: 'snooze', days: 3 },
    ]);
    expect((await one.post({ action: 'snooze' })).status).toBe(400);
    expect((await one.post({ action: 'snooze', days: 99 })).status).toBe(400);
    expect(
      (await api.mail['follow-ups']({ followUpId: 'zzz' }).post({ action: 'dismiss' })).status,
    ).toBe(404);
  });

  it('keeps saved replies as text, and saves and removes them for the linked mailbox', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.templates.get()).data).toEqual([
      { id: 't1', title: 'Thanks', text: 'Thank you.' },
      { id: 't2', title: 'Old', text: 'Hi,\nBye & thanks' },
    ]);
    const saved = await api.mail.templates.post({ title: 'Reply', text: 'Hello' });
    expect(saved.status).toBe(201);
    expect(sent('POST', /\/api\/templates$/)[0]!.json).toEqual({
      title: 'Reply',
      text: 'Hello',
      from: 'me@mail.test',
      mailboxId: 'mbx1',
    });
    expect((await api.mail.templates.post({ title: '', text: 'x' })).status).toBe(400);
    expect((await api.mail.templates.post({ title: 'T', text: '' })).status).toBe(400);
    expect((await api.mail.templates({ templateId: 't1' }).delete()).status).toBe(204);
    expect((await api.mail.templates({ templateId: 'nope' }).delete()).status).toBe(404);
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const api = authedApi((await signUpTestUser()).cookie);
    expect((await api.mail.snoozed.get()).status).toBe(403);
    expect((await api.mail.snooze.post({ ids: ['m1'], until: later() })).status).toBe(403);
    expect((await api.mail['follow-ups'].get()).status).toBe(403);
    expect((await api.mail.templates.get()).status).toBe(403);
  });
});
