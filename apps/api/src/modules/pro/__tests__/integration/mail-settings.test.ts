import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { linkedOwner, startFakeEngine, useFakeEngine, type FakeEngine } from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const audit = (record: string, status = 'ok', found: string[] = ['x']) => ({
  record,
  label: `${record} record`,
  name: 'mail.test',
  status,
  found,
});

function engineSettings() {
  engine.onRest((call) => {
    const { method, path } = call;
    if (method === 'GET') {
      if (path === '/api/mailboxes') {
        return Response.json({
          mailboxes: [
            {
              id: 'mbx2',
              senderAddresses: ['other@mail.test'],
              displayName: 'Other',
              signature: 'not mine',
              autoReplyEnabled: false,
              autoReplySubject: '',
              autoReplyBody: '',
            },
            {
              id: 'mbx1',
              senderAddresses: ['me@mail.test', 'hello@mail.test'],
              displayName: 'Me',
              signature: 'Best,\nMe',
              autoReplyEnabled: true,
              autoReplySubject: 'Away',
              autoReplyBody: 'Back soon',
              autoReplyHtml: '<p><strong>Back soon</strong></p>',
              autoReplyStart: '2026-07-01T00:00:00.000Z',
              autoReplyEnd: '2026-07-10T23:59:59.000Z',
              autoReplyContactsOnly: true,
            },
          ],
        });
      }
      if (path === '/api/mailboxes/mbx1/aliases') {
        return Response.json({
          aliases: [{ id: 'al1', domainId: 'd1', localPart: 'hello', hostname: 'mail.test' }],
          availableDomains: [{ id: 'd1', hostname: 'mail.test' }],
        });
      }
      if (path === '/api/settings/compose') {
        return Response.json({ trackOpensDefault: false, undoSendSeconds: 10 });
      }
      if (path === '/api/settings/spam') return Response.json({ enabled: true });
      if (path === '/api/settings/trash-retention') return Response.json({ days: 30 });
      if (path === '/api/settings/remote-content') return Response.json({ mode: 'ask' });
      if (path === '/api/settings/recipient-addresses') return Response.json({ enabled: false });
      if (path === '/api/attachment-policy') {
        return Response.json({ maxMb: 25, cloudThresholdBytes: 3145728 });
      }
      if (path === '/api/domains') {
        return Response.json({
          domains: [
            {
              id: 'd1',
              hostname: 'mail.test',
              status: 'active',
              sendingProvider: 'resend',
              receivingProvider: 'cloudflare',
              routingEnabled: true,
            },
          ],
        });
      }
      if (path === '/api/domains/d1/dns') {
        return Response.json({
          domain: { id: 'd1' },
          dns: {
            routing: { records: [], missing: [{ type: 'MX' }] },
            sending: [],
            sendingEnabled: true,
            audit: {
              mx: audit('mx'),
              spf: audit('spf', 'missing', []),
              dkim: audit('dkim', 'unknown', []),
              dmarc: audit('dmarc', 'ok', ['v=DMARC1; p=none', 'v=DMARC1; p=reject']),
            },
          },
        });
      }
      return undefined;
    }
    if (path === '/api/mailboxes/mbx1' && method === 'PATCH') return Response.json({ ok: true });
    if (path === '/api/mailboxes' && method === 'POST') {
      return call.json!.localPart === 'taken'
        ? Response.json({ error: 'Mailbox already exists' }, { status: 409 })
        : Response.json({
            id: 'mbx3',
            address: `${call.json!.localPart}@mail.test`,
            type: 'personal',
          });
    }
    if (path === '/api/mailboxes/mbx1/aliases' && method === 'POST') {
      return call.json!.localPart === 'taken'
        ? Response.json({ error: 'An alias already uses this address' }, { status: 409 })
        : Response.json({ id: 'al2' }, { status: 201 });
    }
    if (path === '/api/mailboxes/mbx1/aliases' && method === 'DELETE') {
      return call.query.get('aliasId') === 'al1'
        ? Response.json({ ok: true })
        : Response.json({ error: 'Alias not found' }, { status: 404 });
    }
    if (path.startsWith('/api/settings/') && method === 'PATCH') {
      return Response.json({ ok: true });
    }
    if (path === '/api/domains' && method === 'POST')
      return Response.json({ domain: { id: 'd2' } });
    if (path === '/api/domains/d1/dns/setup') {
      return call.json!.replaceMx
        ? Response.json({ domain: {}, dns: {} })
        : Response.json(
            { error: 'Another service receives mail', code: 'MX_CONFLICT' },
            { status: 409 },
          );
    }
    return undefined;
  });
}

const sent = (method: string, path: string) =>
  engine.restCalls.filter((call) => call.method === method && call.path === path);

describe('mail settings', () => {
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
    engineSettings();
  });

  it('shows the linked mailbox, its preferences and the limits, and no other mailbox', async () => {
    const { api } = await linkedOwner();
    const { data, status } = await api.mail.settings.get();
    expect(status).toBe(200);
    // The test client turns date strings into dates; the wire carries strings.
    expect(JSON.parse(JSON.stringify(data))).toEqual({
      mailbox: {
        id: 'mbx1',
        address: 'me@mail.test',
        displayName: 'Me',
        signature: 'Best,\nMe',
        autoReply: {
          enabled: true,
          subject: 'Away',
          body: 'Back soon',
          html: '<p><strong>Back soon</strong></p>',
          start: '2026-07-01T00:00:00.000Z',
          end: '2026-07-10T23:59:59.000Z',
          contactsOnly: true,
        },
      },
      aliases: [{ id: 'al1', address: 'hello@mail.test' }],
      aliasDomains: [{ id: 'd1', hostname: 'mail.test' }],
      preferences: {
        undoSendSeconds: 10,
        spamProtection: true,
        trashDays: 30,
        remoteContent: 'ask',
        fullAddresses: false,
      },
      limits: { attachmentMaxMb: 25 },
    });
  });

  it('changes only the fields sent, on the linked mailbox', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.settings.mailbox.patch({ signature: 'Regards' })).status).toBe(200);
    await api.mail.settings.mailbox.patch({
      displayName: 'Me Too',
      autoReply: { enabled: false, subject: 'S', body: 'B' },
      // Not a field of this route, and never the mailbox's id.
      ...({ mailboxId: 'mbx2' } as object),
    });
    expect(sent('PATCH', '/api/mailboxes/mbx1').map((call) => call.json)).toEqual([
      { signature: 'Regards' },
      {
        displayName: 'Me Too',
        autoReplyEnabled: false,
        autoReplySubject: 'S',
        autoReplyBody: 'B',
      },
    ]);
    expect(sent('PATCH', '/api/mailboxes/mbx2')).toEqual([]);
  });

  it('sends the first and last day, the formatted message and the contacts choice of an auto-reply, and can clear them', async () => {
    const { api } = await linkedOwner();
    const reply = {
      enabled: true,
      subject: 'Away',
      body: 'Back soon',
      html: '<p>Back soon</p>',
      start: '2026-07-01T00:00:00.000Z',
      end: '2026-07-10T23:59:59.999+02:00',
      contactsOnly: true,
    };
    expect((await api.mail.settings.mailbox.patch({ autoReply: reply })).status).toBe(200);
    await api.mail.settings.mailbox.patch({
      autoReply: { ...reply, html: null, start: null, end: null, contactsOnly: false },
    });
    expect(sent('PATCH', '/api/mailboxes/mbx1').map((call) => call.json)).toEqual([
      {
        autoReplyEnabled: true,
        autoReplySubject: 'Away',
        autoReplyBody: 'Back soon',
        autoReplyHtml: '<p>Back soon</p>',
        autoReplyStart: '2026-07-01T00:00:00.000Z',
        autoReplyEnd: '2026-07-10T23:59:59.999+02:00',
        autoReplyContactsOnly: true,
      },
      {
        autoReplyEnabled: true,
        autoReplySubject: 'Away',
        autoReplyBody: 'Back soon',
        autoReplyHtml: null,
        autoReplyStart: null,
        autoReplyEnd: null,
        autoReplyContactsOnly: false,
      },
    ]);
  });

  it('refuses an auto-reply date that is not a date, or an end before the start', async () => {
    const { api } = await linkedOwner();
    const base = { enabled: true, subject: 'S', body: 'B' };
    for (const dates of [
      { start: 'tomorrow' },
      { end: '2026-13-45' },
      { start: '2026-07-10T00:00:00.000Z', end: '2026-07-01T00:00:00.000Z' },
    ]) {
      expect(
        (await api.mail.settings.mailbox.patch({ autoReply: { ...base, ...dates } })).status,
      ).toBe(400);
    }
    expect(sent('PATCH', '/api/mailboxes/mbx1')).toEqual([]);
  });

  it('refuses a signature or auto-reply that is too long', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.settings.mailbox.patch({ signature: 'x'.repeat(10_001) })).status).toBe(
      400,
    );
    expect(
      (
        await api.mail.settings.mailbox.patch({
          autoReply: { enabled: true, subject: 's'.repeat(201), body: '' },
        })
      ).status,
    ).toBe(400);
    expect(engine.restCalls).toEqual([]);
  });

  it('sends each preference to its own setting', async () => {
    const { api } = await linkedOwner();
    const res = await api.mail.settings.preferences.patch({
      undoSendSeconds: 15,
      spamProtection: false,
      trashDays: null,
      remoteContent: 'new_sender',
      fullAddresses: true,
    });
    expect(res.status).toBe(200);
    const body = (path: string) => sent('PATCH', path)[0]?.json;
    expect(body('/api/settings/compose')).toEqual({ undoSendSeconds: 15 });
    expect(body('/api/settings/spam')).toEqual({ enabled: false });
    expect(body('/api/settings/trash-retention')).toEqual({ days: null });
    expect(body('/api/settings/remote-content')).toEqual({ mode: 'new_sender' });
    expect(body('/api/settings/recipient-addresses')).toEqual({ enabled: true });
  });

  it('refuses a preference the engine would not take', async () => {
    const { api } = await linkedOwner();
    for (const bad of [
      { undoSendSeconds: 7 },
      { trashDays: 0 },
      { trashDays: 366 },
      { remoteContent: 'always' },
    ]) {
      expect((await api.mail.settings.preferences.patch(bad as never)).status).toBe(400);
    }
    expect((await api.mail.settings.preferences.patch({})).status).toBe(400);
    expect(engine.restCalls).toEqual([]);
  });

  it('adds and removes an alias, saying when the address is taken', async () => {
    const { api } = await linkedOwner();
    const added = await api.mail.settings.aliases.post({ domainId: 'd1', localPart: 'News' });
    expect(added.status).toBe(201);
    expect(sent('POST', '/api/mailboxes/mbx1/aliases')[0]!.json).toEqual({
      domainId: 'd1',
      localPart: 'news',
    });
    expect(
      (await api.mail.settings.aliases.post({ domainId: 'd1', localPart: 'taken' })).status,
    ).toBe(409);
    expect(
      (await api.mail.settings.aliases.post({ domainId: 'd1', localPart: 'a b' })).status,
    ).toBe(400);
    expect((await api.mail.settings.aliases({ aliasId: 'al1' }).delete()).status).toBe(204);
    expect((await api.mail.settings.aliases({ aliasId: 'zzz' }).delete()).status).toBe(404);
  });

  it('lists each domain with what its records say', async () => {
    const { api } = await linkedOwner();
    const { data } = await api.mail.domains.get();
    expect(data).toEqual([
      {
        id: 'd1',
        hostname: 'mail.test',
        status: 'active',
        receiving: 'cloudflare',
        sending: 'resend',
        missingRouting: ['MX'],
        checks: [
          { record: 'mx', label: 'mx record', status: 'ok', found: ['x'] },
          { record: 'spf', label: 'spf record', status: 'missing', found: [] },
          { record: 'dkim', label: 'dkim record', status: 'unknown', found: [] },
          {
            record: 'dmarc',
            label: 'dmarc record',
            status: 'ok',
            found: ['v=DMARC1; p=none', 'v=DMARC1; p=reject'],
          },
        ],
      },
    ]);
  });

  it('adds a domain and sets a record up, asking before it replaces a receiving service', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.domains.post({ hostname: ' New.Example.com ' })).status).toBe(201);
    expect(sent('POST', '/api/domains')[0]!.json).toEqual({
      hostname: 'new.example.com',
      enableRouting: true,
      enableSending: true,
    });
    expect((await api.mail.domains.post({ hostname: 'not a domain' })).status).toBe(400);
    const setup = api.mail.domains({ domainId: 'd1' }).setup;
    const conflict = await setup.post({ record: 'mx' });
    expect(conflict.status).toBe(409);
    expect(JSON.stringify(conflict.error?.value)).toContain('Another service receives mail');
    expect((await setup.post({ record: 'mx', replaceMx: true })).status).toBe(200);
    expect((await setup.post({ record: 'txt' as never })).status).toBe(400);
  });

  it('lists your mailboxes, saying which one this app reads', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.mailboxes.get()).data).toEqual([
      { id: 'mbx2', address: 'other@mail.test', displayName: 'Other', current: false },
      { id: 'mbx1', address: 'me@mail.test', displayName: 'Me', current: true },
    ]);
  });

  it('makes a new mailbox on a domain of yours, and says when the address is taken', async () => {
    const { api } = await linkedOwner();
    const made = await api.mail.mailboxes.post({
      localPart: 'Sales',
      domainId: 'd1',
      displayName: 'Sales team',
    });
    expect(made.status).toBe(201);
    expect(made.data).toEqual({ id: 'mbx3', address: 'sales@mail.test' });
    expect(sent('POST', '/api/mailboxes')[0]!.json).toEqual({
      localPart: 'sales',
      domainId: 'd1',
      displayName: 'Sales team',
      type: 'personal',
    });
    expect((await api.mail.mailboxes.post({ localPart: 'taken', domainId: 'd1' })).status).toBe(
      409,
    );
    for (const localPart of ['a b', '', 'x'.repeat(65), 'a@b']) {
      expect((await api.mail.mailboxes.post({ localPart, domainId: 'd1' })).status).toBe(400);
    }
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const api = authedApi((await signUpTestUser()).cookie);
    expect((await api.mail.settings.get()).status).toBe(403);
    expect((await api.mail.settings.mailbox.patch({ signature: 'x' })).status).toBe(403);
    expect((await api.mail.domains.get()).status).toBe(403);
    expect((await api.mail.domains.post({ hostname: 'a.example.com' })).status).toBe(403);
    expect((await api.mail.mailboxes.get()).status).toBe(403);
    expect((await api.mail.mailboxes.post({ localPart: 'x', domainId: 'd1' })).status).toBe(403);
  });
});
