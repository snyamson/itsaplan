import { beforeEach, describe, expect, it } from 'bun:test';
import { db, projectDocument } from '@repo/db';
import { eq } from 'drizzle-orm';
import { api as anonymous, authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createRole } from '#tests/helpers/roles';

const block = (databaseId: number) => ({
  type: 'doc',
  content: [{ type: 'database', attrs: { databaseId, blockId: 'b1' } }],
});

async function setup() {
  const owner = await signUpTestUser({ name: 'Ama Owner' });
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const project = api.projects({ projectKey: 'MKT' });
  const documentId = (await project.documents.post({})).data!.id;
  const database = (await project.databases.post({ name: 'Farms', documentId })).data!;
  const databaseId = database.id;
  const route = project.databases({ databaseId });
  const member = (await route.fields.post({ name: 'Lead', type: 'member' })).data!.fields.at(-1)!;
  const nameField = database.fields[0]!.id;
  await route.rows.post({ values: { [nameField]: 'Beyin', [member.id]: owner.userId } });
  const putBlock = (content: unknown) =>
    db
      .update(projectDocument)
      .set({ contentJson: content as Record<string, unknown> })
      .where(eq(projectDocument.id, documentId));
  await putBlock(block(databaseId));
  const shares = project.documents({ documentId })['database-shares'];
  const link = async () => (await api.documents({ documentId }).share.post({})).data!.token!;
  const publicRead = (token: string) =>
    anonymous.share.document({ token }).databases({ databaseId }).get({ query: { documentId } });
  return { api, owner, project, documentId, databaseId, shares, link, publicRead, putBlock };
}

describe('docs database public sharing', () => {
  beforeEach(resetDb);

  it('sends the views, with a member filter holding the name and no id', async () => {
    const { owner, project, link, shares, databaseId, publicRead } = await setup();
    const route = project.databases({ databaseId });
    const member = (await route.get()).data!.fields.at(-1)!;
    await route.views.post({
      name: 'Mine',
      type: 'list',
      config: { filters: [{ fieldId: member.id, op: 'is', value: owner.userId }] },
    });
    const token = await link();
    expect((await publicRead(token)).data!.views).toEqual([]);
    await shares({ databaseId }).put({ shared: true });

    const read = await publicRead(token);

    expect(read.data!.views).toMatchObject([
      { name: 'Mine', config: { filters: [{ op: 'is', value: 'Ama Owner' }] } },
    ]);
    expect(JSON.stringify(read.data)).not.toContain(owner.userId);
  });

  it('shows no rows until switched on', async () => {
    const { link, publicRead } = await setup();
    const token = await link();

    const read = await publicRead(token);

    expect(read.data).toMatchObject({ name: 'Farms', fields: [], rows: [] });
  });

  it('shows every row and column once switched on, with member names and no ids', async () => {
    const { owner, link, shares, databaseId, publicRead } = await setup();
    const token = await link();

    expect((await shares({ databaseId }).put({ shared: true })).status).toBe(204);
    const read = await publicRead(token);

    expect(read.data!.fields.map((field) => field.name)).toEqual(['Name', 'Lead']);
    expect(read.data!.rows).toHaveLength(1);
    expect(JSON.stringify(read.data)).toContain('Ama Owner');
    expect(JSON.stringify(read.data)).not.toContain(owner.userId);
    expect((await shares.get()).data).toEqual({ linked: true, databaseIds: [databaseId] });
  });

  it('stops when the block is removed from the page', async () => {
    const { link, shares, databaseId, publicRead, putBlock } = await setup();
    const token = await link();
    await shares({ databaseId }).put({ shared: true });

    await putBlock({ type: 'doc', content: [{ type: 'paragraph' }] });

    expect((await publicRead(token)).status).toBe(404);
  });

  it('stops when the link is revoked, and starts off again for a new one', async () => {
    const { api, documentId, link, shares, databaseId, publicRead } = await setup();
    const first = await link();
    await shares({ databaseId }).put({ shared: true });

    await api.documents({ documentId }).share.delete();
    expect((await publicRead(first)).status).toBe(404);

    const second = await link();
    expect((await publicRead(second)).data).toMatchObject({ rows: [] });
    expect((await shares.get()).data).toEqual({ linked: true, databaseIds: [] });
  });

  it('switches off', async () => {
    const { link, shares, databaseId, publicRead } = await setup();
    const token = await link();
    await shares({ databaseId }).put({ shared: true });

    await shares({ databaseId }).put({ shared: false });

    expect((await publicRead(token)).data).toMatchObject({ rows: [] });
  });

  it('needs a public link to switch on', async () => {
    const { shares, databaseId } = await setup();

    expect((await shares({ databaseId }).put({ shared: true })).status).toBe(409);
    expect((await shares.get()).data).toEqual({ linked: false, databaseIds: [] });
  });

  it('refuses a role that may not edit Docs', async () => {
    const { api, documentId, databaseId, link } = await setup();
    await link();
    const role = await createRole(api, 'MKT', {
      name: 'Reader',
      permissions: { documents: { read: true } },
    });
    const reader = await signUpTestUser();
    const invite = await api
      .projects({ projectKey: 'MKT' })
      .invites.post({ email: reader.email, role: 'member', roleId: role.data!.id });
    const theirs = authedApi(reader.cookie);
    await theirs.invites({ token: invite.data!.token }).accept.post();

    const route = theirs.projects({ projectKey: 'MKT' }).documents({ documentId });
    const put = await route['database-shares']({ databaseId }).put({ shared: true });

    expect(put.status).toBe(403);
  });

  it('counts the pages that show a database', async () => {
    const { project, databaseId } = await setup();
    await project.documents.post({
      content: `<div data-type="database" data-database-id="${databaseId}"></div>`,
    });
    await project.documents.post({ content: 'no database here' });

    const usage = await project.databases({ databaseId }).usage.get();

    expect(usage.data).toEqual({ pages: 2 });
  });
});
