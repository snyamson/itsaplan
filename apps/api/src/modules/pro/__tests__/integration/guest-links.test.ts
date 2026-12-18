import { beforeEach, describe, expect, it } from 'bun:test';
import { db, documentAsset, documentLinkAccess, notification, projectDocument } from '@repo/db';
import { eq } from 'drizzle-orm';
import { api, authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { resetVisits } from '../../forms/visitor';

const KEY_A = 'a'.repeat(40);
const KEY_B = 'b'.repeat(40);
const as = (key: string) => ({ headers: { 'x-guest-key': key } });

const contentJson = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }],
};
const insert = (from: number, text: string) => ({
  stepType: 'replace',
  from,
  to: from,
  slice: { content: [{ type: 'text', text }] },
});

// An owner with a shared page. `access` is the level the link is given, `guests` whether the
// instance lets people with a link do more than read.
async function setup(access: 'view' | 'comment' | 'edit' = 'comment', guests = true) {
  const owner = await signUpTestUser({ name: 'Owner' });
  const client = authedApi(owner.cookie);
  await createProject(client, { key: 'GST', name: 'Guests' });
  const docs = client.projects({ projectKey: 'GST' }).documents;
  const made = await docs.post({ title: 'Guide', content: 'Hello world', contentJson });
  const id = made.data!.id;
  const share = (await client.documents({ documentId: id }).share.post()).data!;
  await client.god['sharing-settings'].put({ enabled: true, guests });
  if (access !== 'view') {
    const set = await client.documents({ documentId: id }).share.access.put({ access });
    expect(set.status).toBe(200);
  }
  const page = api.share.document({ token: share.token }).documents({ documentId: id });
  return { owner, client, docs, id, token: share.token, page, doc: docs({ documentId: id }) };
}

const version = async (t: Awaited<ReturnType<typeof setup>>) =>
  (await t.client.projects({ projectKey: 'GST' }).documents({ documentId: t.id }).get()).data!
    .version;

describe('what a page link allows', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  it('reads only until the instance allows guests and the owner sets a level', async () => {
    const t = await setup('view', false);
    expect((await api.share.document({ token: t.token }).access.get()).data).toEqual({
      access: 'view',
    });
    const refused = await t.client.documents({ documentId: t.id }).share.access.put({
      access: 'comment',
    });
    expect(refused.status).toBe(403);
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(403);
    expect((await t.page.session.post()).status).toBe(403);
  });

  it('reads the level the owner set, and view again once the instance stops allowing guests', async () => {
    const t = await setup('comment');
    expect((await api.share.document({ token: t.token }).access.get()).data?.access).toBe(
      'comment',
    );
    await t.client.god['sharing-settings'].put({ enabled: true, guests: false });
    expect((await api.share.document({ token: t.token }).access.get()).data?.access).toBe('view');
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(403);
    await t.client.god['sharing-settings'].put({ enabled: true, guests: true });
    expect((await api.share.document({ token: t.token }).access.get()).data?.access).toBe(
      'comment',
    );
  });

  it('needs the public link on before a level is set', async () => {
    const t = await setup('view');
    await t.client.documents({ documentId: t.id }).share.delete();
    const set = await t.client.documents({ documentId: t.id }).share.access.put({
      access: 'comment',
    });
    expect(set.status).toBe(409);
  });

  it('goes back to view when the link is made again', async () => {
    const t = await setup('edit');
    await t.client.documents({ documentId: t.id }).share.delete();
    const again = (await t.client.documents({ documentId: t.id }).share.post()).data!;
    expect((await api.share.document({ token: t.token }).access.get()).status).toBe(404);
    expect((await api.share.document({ token: again.token }).access.get()).data?.access).toBe(
      'view',
    );
  });

  it('does not let a manager of another page set the level', async () => {
    const t = await setup('view');
    const stranger = await signUpTestUser({ name: 'Stranger' });
    const set = await authedApi(stranger.cookie)
      .documents({ documentId: t.id })
      .share.access.put({ access: 'edit' });
    expect([403, 404]).toContain(set.status);
  });
});

describe('comments through a page link', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  async function thread(t: Awaited<ReturnType<typeof setup>>, key = KEY_A) {
    const posted = await t.page.comments.post(
      {
        body: 'Is this right?',
        quote: 'Hello',
        from: 1,
        to: 6,
        version: await version(t),
        guestName: 'Ana',
      },
      as(key),
    );
    expect(posted.status).toBe(201);
    return posted.data!.id;
  }

  it('lets a visitor comment, reply, edit their own comment and resolve a thread', async () => {
    const t = await setup('comment');
    const id = await thread(t);
    const reply = await t.page.comments.post(
      { body: 'And this?', parentId: id, guestName: 'Ana' },
      as(KEY_A),
    );
    expect(reply.status).toBe(201);
    const edited = await t.page
      .comments({ commentId: id })
      .patch({ body: 'Is it right?' }, as(KEY_A));
    expect(edited.status).toBe(200);
    const resolved = await t.page.comments({ commentId: id }).patch({ resolved: true }, as(KEY_B));
    expect(resolved.status).toBe(200);

    const listed = (await t.page.comments.get(as(KEY_A))).data!;
    expect(listed.map((c) => [c.body, c.guest, c.mine])).toEqual([
      ['Is it right?', true, true],
      ['And this?', true, true],
    ]);
    expect(listed[0]!.resolvedAt).not.toBeNull();
    expect(listed[0]!.authorId).toBeNull();
    // Nothing that names the key comes back.
    expect(JSON.stringify(listed)).not.toContain(KEY_A);
    expect(JSON.stringify(listed)).not.toContain('keyHash');
    const other = (await t.page.comments.get(as(KEY_B))).data!;
    expect(other.map((c) => c.mine)).toEqual([false, false]);
    const anonymous = (await t.page.comments.get()).data!;
    expect(anonymous.map((c) => c.mine)).toEqual([false, false]);
  });

  it('keeps one visitor from editing the comment of another, or of a gone account', async () => {
    const t = await setup('comment');
    const id = await thread(t);
    const edit = (key: string, commentId: string) =>
      t.page.comments({ commentId }).patch({ body: 'Changed' }, as(key));
    expect((await edit(KEY_B, id)).status).toBe(403);
    expect((await edit(KEY_A, id)).status).toBe(200);

    const member = await t.doc.comments.post({
      body: 'From a member',
      quote: 'Hello',
      from: 1,
      to: 6,
      version: await version(t),
    });
    const memberId = member.data!.id;
    expect((await edit(KEY_A, memberId)).status).toBe(403);
    // A comment whose author account was deleted has no author either, and no visitor owns it.
    await db.execute(
      `update document_comment set author_id = null where id = '${memberId}'` as never,
    );
    expect((await edit(KEY_A, memberId)).status).toBe(403);
  });

  it('shows the members a visitor comment as a visitor comment', async () => {
    const t = await setup('comment');
    const id = await thread(t);
    await t.page.comments.post({ body: 'Thanks', parentId: id, guestName: 'Ana' }, as(KEY_A));
    const seen = (await t.doc.comments.get()).data!;
    expect(seen.every((c) => c.guest && !c.mine && c.authorName === 'Ana')).toBe(true);
  });

  it('tells the page owner once about a visitor comment, and mentions nobody', async () => {
    const t = await setup('comment');
    const id = await thread(t);
    const told = () => db.select().from(notification);
    const first = await told();
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      userId: t.owner.userId,
      type: 'commented',
      actorUserId: null,
      actorName: 'Ana',
      documentId: t.id,
      documentCommentId: id,
    });
    // A mention a visitor types reaches nobody, and a second note waits until the first is read.
    await t.page.comments.post(
      { body: 'Thanks @owner', parentId: id, guestName: 'Ana' },
      as(KEY_A),
    );
    expect(await told()).toHaveLength(1);
    await db.update(notification).set({ readAt: new Date() });
    await t.page.comments.post({ body: 'Again', parentId: id, guestName: 'Ana' }, as(KEY_A));
    const after = await told();
    expect(after).toHaveLength(2);
    expect(after.every((row) => row.type === 'commented')).toBe(true);
  });

  it('lists a visitor reply with the visitor name in the for-you list', async () => {
    const t = await setup('comment');
    const mine = await t.doc.comments.post({
      body: 'A question',
      quote: 'Hello',
      from: 1,
      to: 6,
      version: await version(t),
    });
    await t.page.comments.post(
      { body: 'An answer', parentId: mine.data!.id, guestName: 'Ana' },
      as(KEY_A),
    );
    const list = (await t.client.projects({ projectKey: 'GST' }).documents['for-you'].get()).data!;
    expect(list[0]).toMatchObject({ authorName: 'Ana', authorId: null, guest: true });
  });

  it('keeps the name a guest gives, cleaned to one line, and needs one', async () => {
    const t = await setup('comment');
    const base = { body: 'Hi', quote: 'Hello', from: 1, to: 6, version: await version(t) };
    expect((await t.page.comments.post({ ...base, guestName: '' }, as(KEY_A))).status).toBe(422);
    for (const guestName of ['   ', ' ‮']) {
      expect((await t.page.comments.post({ ...base, guestName }, as(KEY_A))).status).toBe(400);
    }
    const long = 'x'.repeat(60);
    const posted = await t.page.comments.post(
      {
        ...base,
        guestName: `  Ana
  Lopez ${long}`,
      },
      as(KEY_A),
    );
    expect(posted.status).toBe(201);
    const name = (await t.doc.comments.get()).data![0]!.authorName!;
    expect(name.startsWith('Ana Lopez x')).toBe(true);
    expect(name.length).toBe(60);
  });

  it('shows a guest the names of members but not their ids', async () => {
    const t = await setup('comment');
    await t.doc.comments.post({
      body: 'From a member',
      quote: 'Hello',
      from: 1,
      to: 6,
      version: await version(t),
    });
    const seen = (await t.page.comments.get(as(KEY_A))).data!;
    expect(seen[0]!.authorName).toBe('Owner');
    expect(seen[0]!.authorId).toBeNull();
  });

  it('turns linked issues off when the link is set to edit', async () => {
    const t = await setup('comment');
    await t.client.documents({ documentId: t.id }).share.post({ includeIssues: true });
    const flag = async () =>
      (await db.select().from(projectDocument).where(eq(projectDocument.id, t.id)))[0]!
        .shareIncludeIssues;
    expect(await flag()).toBe(true);
    await t.client.documents({ documentId: t.id }).share.access.put({ access: 'edit' });
    expect(await flag()).toBe(false);
  });

  it('answers 400 without a guest key, and refuses a comment on a view-only link', async () => {
    const t = await setup('comment');
    const body = {
      body: 'Hi',
      quote: 'Hello',
      from: 1,
      to: 6,
      version: await version(t),
      guestName: 'Ana',
    };
    expect((await t.page.comments.post(body)).status).toBe(400);
    expect((await t.page.comments.post(body, { headers: { 'x-guest-key': 'short' } })).status).toBe(
      400,
    );
    await db.delete(documentLinkAccess);
    expect((await t.page.comments.post(body, as(KEY_A))).status).toBe(403);
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(403);
  });

  it('stops at once when the link is revoked, expires, or the page leaves the link', async () => {
    const t = await setup('comment');
    const other = (await t.docs.post({ title: 'Other', content: 'x', contentJson })).data!;
    const outside = api.share.document({ token: t.token }).documents({ documentId: other.id });
    expect((await outside.comments.get(as(KEY_A))).status).toBe(404);

    await db
      .update(projectDocument)
      .set({ shareExpiresAt: new Date(Date.now() - 1000) })
      .where(eq(projectDocument.id, t.id));
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(404);
    await db
      .update(projectDocument)
      .set({ shareExpiresAt: null })
      .where(eq(projectDocument.id, t.id));
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(200);
    await t.client.documents({ documentId: t.id }).share.delete();
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(404);
  });

  it('stops when the page is made private or the instance closes sharing', async () => {
    const t = await setup('comment');
    await t.client.god['sharing-settings'].put({ enabled: false });
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(404);
    await t.client.god['sharing-settings'].put({ enabled: true });
    await db.update(projectDocument).set({ isPrivate: true }).where(eq(projectDocument.id, t.id));
    expect((await t.page.comments.get(as(KEY_A))).status).toBe(404);
  });

  it('answers 429 past the budget of a link', async () => {
    const t = await setup('comment');
    const id = await thread(t);
    let last = 201;
    for (let i = 0; i < 125 && last !== 429; i++)
      last = (await t.page.comments.post({ body: 'x', parentId: id, guestName: 'Ana' }, as(KEY_A)))
        .status;
    expect(last).toBe(429);
  });
});

describe('editing through a page link', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  it('lets a visitor edit the text, which the members then read', async () => {
    const t = await setup('edit');
    const opened = await t.page.session.post();
    expect(opened.status).toBe(200);
    const session = opened.data!;
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(1, 'Big ')],
      content: 'Big Hello world',
    });
    expect(saved.status).toBe(200);
    expect(saved.data?.updatedByUserId).toBeNull();
    const read = (await t.doc.get()).data!;
    expect(read.content).toBe('Big Hello world');
    expect(read.updatedByUserId).toBeNull();

    const changes = await t.page.steps.get({
      query: { epoch: session.epoch, version: 0 },
    });
    expect(changes.data?.steps).toHaveLength(1);
  });

  it('needs the edit level, and refuses a locked page', async () => {
    const t = await setup('comment');
    expect((await t.page.session.post()).status).toBe(403);
    await t.client.documents({ documentId: t.id }).share.access.put({ access: 'edit' });
    await db.update(projectDocument).set({ isLocked: true }).where(eq(projectDocument.id, t.id));
    expect((await t.page.session.post()).status).toBe(409);
  });

  it('stops saving when the instance stops allowing guests', async () => {
    const t = await setup('edit');
    const session = (await t.page.session.post()).data!;
    await t.client.god['sharing-settings'].put({ enabled: true, guests: false });
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(1, 'X')],
      content: 'XHello world',
    });
    expect(saved.status).toBe(403);
  });

  it('refuses a step that does not fit the page', async () => {
    const t = await setup('edit');
    const session = (await t.page.session.post()).data!;
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(500, 'X')],
      content: 'x',
    });
    expect(saved.status).toBe(400);
  });

  it('does not notify members of a mention the visitor types', async () => {
    const t = await setup('edit');
    const session = (await t.page.session.post()).data!;
    const before = await db.select().from(notification);
    const mention = {
      stepType: 'replace',
      from: 1,
      to: 1,
      slice: { content: [{ type: 'mention', attrs: { username: 'owner' } }] },
    };
    await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [mention],
      content: '@owner Hello world',
    });
    expect(await db.select().from(notification)).toHaveLength(before.length);
  });

  it('shows the linked issues of a page to a link that only reads or comments, not to one that edits', async () => {
    const t = await setup('view');
    await t.client
      .projects({ projectKey: 'GST' })
      .issues.post({ title: 'Secret plan', columnId: await columnId(t.client) });
    await t.docs({ documentId: t.id }).patch({ content: 'See GST-1.', version: await version(t) });
    await t.client.documents({ documentId: t.id }).share.post({ includeIssues: true });
    const read = () => api.share.document({ token: t.token }).get();
    expect((await read()).data?.issues).toHaveLength(1);
    await t.client.documents({ documentId: t.id }).share.access.put({ access: 'edit' });
    expect((await read()).data?.issues).toEqual([]);
  });

  it('keeps the link address of an image out of the page', async () => {
    const t = await setup('edit');
    const [asset] = await db
      .insert(documentAsset)
      .values({
        documentId: t.id,
        s3Key: 'k',
        filename: 'a.png',
        contentType: 'image/png',
        sizeBytes: 1,
      })
      .returning();
    const shared = `/media/share/document/${t.token}/assets/${asset!.publicId}/raw`;
    const session = (await t.page.session.post()).data!;
    const picture = (src: string) => ({
      stepType: 'replace',
      from: 0,
      to: 0,
      slice: { content: [{ type: 'image', attrs: { src, alt: 'a' } }] },
    });
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [picture(shared)],
      content: '',
    });
    expect(saved.status).toBe(200);
    const read = (await t.doc.get()).data!;
    expect(read.content).not.toContain(t.token);
    expect(read.content).toContain(`/documents/${t.id}/assets/${asset!.publicId}/raw`);
    const unknown = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version + 1,
      clientId: 'guest-1',
      steps: [
        picture(
          `/media/share/document/${t.token}/assets/${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}/raw`,
        ),
      ],
      content: '',
    });
    expect(unknown.status).toBe(400);
  });
});

async function columnId(client: ReturnType<typeof authedApi>) {
  const scaffold = (await client.projects({ projectKey: 'GST' }).get()).data!;
  return scaffold.columns[0]!.id;
}

describe('what a visitor save stores as the page text', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  it('writes the text from the steps and ignores the text the visitor sent', async () => {
    const t = await setup('edit');
    const session = (await t.page.session.post()).data!;
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(1, 'Big ')],
      content: 'Hidden words for search and agents',
    });
    expect(saved.status).toBe(200);
    const read = (await t.doc.get()).data!;
    expect(read.content).toBe('Big Hello world');
  });

  it('keeps typed markup and HTML as text', async () => {
    const t = await setup('edit');
    const session = (await t.page.session.post()).data!;
    await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(1, '<!-- hidden --> *x* [a](b) ')],
      content: '',
    });
    const content = (await t.doc.get()).data!.content;
    expect(content).toContain('\\<!-- hidden --\\> \\*x\\* \\[a\\](b) ');
  });
});

describe('the change marker of a link', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  it('moves with the level, a comment and a save, and stops with the link', async () => {
    const t = await setup('edit');
    const rev = async () => (await t.page.rev.get()).data?.rev;
    const start = await rev();
    expect(start).toBeString();
    expect(await rev()).toBe(start);

    await t.page.comments.post(
      {
        body: 'Hi',
        quote: 'Hello',
        from: 1,
        to: 6,
        version: await version(t),
        guestName: 'Ana',
      },
      as(KEY_A),
    );
    const afterComment = await rev();
    expect(afterComment).not.toBe(start);

    const session = (await t.page.session.post()).data!;
    const afterSession = await rev();
    await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [insert(1, 'Big ')],
      content: '',
    });
    const afterSave = await rev();
    expect(afterSave).not.toBe(afterSession);

    await t.client.documents({ documentId: t.id }).share.access.put({ access: 'comment' });
    expect(await rev()).not.toBe(afterSave);

    await t.client.documents({ documentId: t.id }).share.delete();
    expect((await t.page.rev.get()).status).toBe(404);
  });

  it('is read on a link that only reads, so a reader learns when the level changes', async () => {
    const t = await setup('view');
    const before = (await t.page.rev.get()).data?.rev;
    expect(before).toBeString();
    await t.client.documents({ documentId: t.id }).share.access.put({ access: 'comment' });
    expect((await t.page.rev.get()).data?.rev).not.toBe(before);
  });
});

describe('files in a page opened through a link', () => {
  beforeEach(async () => {
    await resetDb();
    resetVisits();
  });

  it('gives a visitor the link address of an attached file and stores the page address', async () => {
    const t = await setup('edit');
    const asset = (
      await t.doc.assets.post({
        file: new File(['pdf bytes'], 'plan.pdf', { type: 'application/pdf' }),
      })
    ).data!;
    const shared = `/media/share/document/${t.token}/assets/${asset.id}/raw`;
    const session = (await t.page.session.post()).data!;
    const saved = await t.page.steps.post({
      epoch: session.epoch,
      version: session.version,
      clientId: 'guest-1',
      steps: [
        {
          stepType: 'replace',
          from: 0,
          to: 0,
          slice: {
            content: [{ type: 'file', attrs: { src: shared, name: 'plan.pdf', size: 9 } }],
          },
        },
      ],
      content: '',
    });
    expect(saved.status).toBe(200);
    const read = (await t.doc.get()).data!;
    expect(JSON.stringify(read.contentJson)).not.toContain(t.token);
    expect(read.content).toContain('[plan.pdf](');
    expect(read.content).toContain(`/documents/${t.id}/assets/${asset.id}/raw`);

    const again = (await t.page.session.post()).data!;
    expect(JSON.stringify(again.contentJson)).toContain(shared);
    const raw = await api.share
      .document({ token: t.token })
      .assets({ publicId: asset.id })
      .raw.get();
    expect(raw.status).toBe(200);
  });
});
