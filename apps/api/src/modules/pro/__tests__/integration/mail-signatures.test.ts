import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'bun:test';
import { authedApi } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { linkedOwner, startFakeEngine, useFakeEngine, type FakeEngine } from './fake-mail-engine';

let engine: FakeEngine;
let restore: () => void;

const LOGO = '<p><strong>Ama</strong></p><p><img src="https://site.test/logo.png" width="120"></p>';

const engineSignature = () =>
  engine.restCalls.filter((call) => call.method === 'PATCH' && call.path === '/api/mailboxes/mbx1');

describe('mail signatures', () => {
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
    engine.onRest((call) =>
      call.method === 'PATCH' && call.path === '/api/mailboxes/mbx1'
        ? Response.json({ ok: true })
        : undefined,
    );
  });

  it('starts with none, and keeps what you write with its picture and formatting', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.signatures.get()).data).toEqual({
      signatures: [],
      newId: null,
      replyId: null,
    });
    const made = await api.mail.signatures.post({ name: 'Work', html: LOGO });
    expect(made.status).toBe(201);
    const { data } = await api.mail.signatures.get();
    expect(data!.signatures).toEqual([{ id: made.data!.id, name: 'Work', html: LOGO }]);
  });

  it('changes and removes a signature, and answers 404 for one that is not there', async () => {
    const { api } = await linkedOwner();
    const { id } = (await api.mail.signatures.post({ name: 'A', html: '<p>a</p>' })).data!;
    expect(
      (await api.mail.signatures({ signatureId: id }).patch({ name: 'B', html: '<p>b</p>' }))
        .status,
    ).toBe(200);
    expect((await api.mail.signatures.get()).data!.signatures[0]).toMatchObject({
      name: 'B',
      html: '<p>b</p>',
    });
    expect((await api.mail.signatures({ signatureId: 'nope' }).patch({ name: 'x' })).status).toBe(
      404,
    );
    expect((await api.mail.signatures({ signatureId: id }).delete()).status).toBe(204);
    expect((await api.mail.signatures({ signatureId: id }).delete()).status).toBe(404);
  });

  it('refuses a signature without a name or that is far too long', async () => {
    const { api } = await linkedOwner();
    expect((await api.mail.signatures.post({ name: '', html: '<p>a</p>' })).status).toBe(400);
    expect(
      (await api.mail.signatures.post({ name: 'x'.repeat(101), html: '<p>a</p>' })).status,
    ).toBe(400);
    expect((await api.mail.signatures.post({ name: 'A', html: 'x'.repeat(50_001) })).status).toBe(
      400,
    );
  });

  it('chooses one for new mail and one for replies, and forgets a choice when that signature goes', async () => {
    const { api } = await linkedOwner();
    const first = (await api.mail.signatures.post({ name: 'A', html: '<p>a</p>' })).data!.id;
    const second = (await api.mail.signatures.post({ name: 'B', html: '<p>b</p>' })).data!.id;
    expect(
      (await api.mail['signature-defaults'].patch({ newId: first, replyId: second })).status,
    ).toBe(200);
    expect((await api.mail.signatures.get()).data).toMatchObject({ newId: first, replyId: second });
    expect(
      (await api.mail['signature-defaults'].patch({ newId: 'nope', replyId: null })).status,
    ).toBe(404);
    await api.mail.signatures({ signatureId: second }).delete();
    expect((await api.mail.signatures.get()).data).toMatchObject({ newId: first, replyId: null });
  });

  it('keeps the engine’s own signature the same as the one for new mail', async () => {
    const { api } = await linkedOwner();
    const id = (await api.mail.signatures.post({ name: 'A', html: '<p>a</p>' })).data!.id;
    await api.mail['signature-defaults'].patch({ newId: null, replyId: id });
    expect(engineSignature()).toHaveLength(0);

    await api.mail['signature-defaults'].patch({ newId: id, replyId: null });
    expect(engineSignature().map((call) => call.json)).toEqual([{ signature: '<p>a</p>' }]);
    await api.mail.signatures({ signatureId: id }).patch({ html: '<p>changed</p>' });
    expect(engineSignature().at(-1)!.json).toEqual({ signature: '<p>changed</p>' });
    await api.mail['signature-defaults'].patch({ newId: null, replyId: null });
    expect(engineSignature().at(-1)!.json).toEqual({ signature: '' });
  });

  it('is closed to everyone but the owner', async () => {
    await linkedOwner();
    const api = authedApi((await signUpTestUser()).cookie);
    expect((await api.mail.signatures.get()).status).toBe(403);
    expect((await api.mail.signatures.post({ name: 'A', html: '<p>a</p>' })).status).toBe(403);
    expect(
      (await api.mail['signature-defaults'].patch({ newId: null, replyId: null })).status,
    ).toBe(403);
  });
});
