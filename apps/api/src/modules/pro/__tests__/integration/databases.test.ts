import { beforeEach, describe, expect, it } from 'bun:test';
import { db } from '@repo/db';
import { docDatabase } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createRole } from '#tests/helpers/roles';

type Client = ReturnType<typeof authedApi>;

async function setupOwner(): Promise<Client> {
  const owner = await signUpTestUser();
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  return api;
}

async function addMember(owner: Client, roleId?: number): Promise<{ api: Client; userId: string }> {
  const user = await signUpTestUser();
  const invite = await owner
    .projects({ projectKey: 'MKT' })
    .invites.post({ email: user.email, role: 'member' });
  const api = authedApi(user.cookie);
  await api.invites({ token: invite.data!.token }).accept.post();
  if (roleId != null) {
    await owner
      .projects({ projectKey: 'MKT' })
      .members({ userId: user.userId })
      .patch({ role: 'member', roleId });
  }
  return { api, userId: user.userId };
}

const databases = (api: Client, projectKey = 'MKT') => api.projects({ projectKey }).databases;

async function createPage(api: Client, isPrivate = false): Promise<number> {
  const created = await api.projects({ projectKey: 'MKT' }).documents.post({ isPrivate });
  return created.data!.id;
}

async function createOn(api: Client, documentId: number): Promise<number> {
  const created = await databases(api).post({ name: 'Farms', documentId });
  expect(created.status).toBe(201);
  return created.data!.id;
}

async function listedIds(api: Client): Promise<number[]> {
  return (await databases(api).get()).data!.map((database) => database.id);
}

describe('docs databases', () => {
  beforeEach(resetDb);

  it('creates a database on a page and reads it back', async () => {
    const owner = await setupOwner();
    const documentId = await createPage(owner);

    const id = await createOn(owner, documentId);
    const read = await databases(owner)({ databaseId: id }).get();

    expect(read.data).toMatchObject({
      name: 'Farms',
      homeDocumentId: documentId,
      isPrivate: false,
      canEdit: true,
      fields: [{ name: 'Name', type: 'text', options: [], position: 1 }],
      rows: [],
    });
    expect(await listedIds(owner)).toEqual([id]);
  });

  it("follows the home page's privacy", async () => {
    const owner = await setupOwner();
    const member = await addMember(owner);
    const documentId = await createPage(owner, true);
    const id = await createOn(owner, documentId);
    const route = databases(member.api)({ databaseId: id });

    expect((await route.get()).status).toBe(404);
    expect((await route.patch({ name: 'Taken' })).status).toBe(404);
    expect((await route.delete()).status).toBe(404);
    expect(await listedIds(member.api)).toEqual([]);
    expect((await databases(owner)({ databaseId: id }).get()).data!.isPrivate).toBe(true);

    const page = owner.projects({ projectKey: 'MKT' }).documents({ documentId });
    const { version } = (await page.get()).data!;
    expect((await page.access.post({ version, isPrivate: false })).status).toBe(200);

    expect((await route.get()).status).toBe(200);
    expect(await listedIds(member.api)).toEqual([id]);
  });

  it("refuses a home page the caller can't open", async () => {
    const owner = await setupOwner();
    const member = await addMember(owner);
    const documentId = await createPage(owner, true);

    const created = await databases(member.api).post({ name: 'Farms', documentId });

    expect(created.status).toBe(404);
  });

  it('becomes private to its owner when the home page is deleted', async () => {
    const owner = await setupOwner();
    const member = await addMember(owner);
    const id = await createOn(owner, await createPage(owner));

    // A page is deleted through the API only after it is archived; the row is what counts.
    await db.update(docDatabase).set({ homeDocumentId: null }).where(eq(docDatabase.id, id));

    expect((await databases(owner)({ databaseId: id }).get()).data!.isPrivate).toBe(true);
    expect((await databases(member.api)({ databaseId: id }).get()).status).toBe(404);
  });

  it('opens to a project owner when the home page and the owner are gone', async () => {
    const owner = await setupOwner();
    const member = await addMember(owner);
    const id = await createOn(owner, await createPage(owner));

    await db
      .update(docDatabase)
      .set({ homeDocumentId: null, ownerUserId: null })
      .where(eq(docDatabase.id, id));

    expect((await databases(owner)({ databaseId: id }).get()).status).toBe(200);
    expect((await databases(member.api)({ databaseId: id }).get()).status).toBe(404);
  });

  it('renames, and lets only its owner or a project owner move it', async () => {
    const owner = await setupOwner();
    const member = await addMember(owner);
    const id = await createOn(owner, await createPage(owner));
    const other = await createPage(owner);
    const route = databases(member.api)({ databaseId: id });

    expect((await route.patch({ name: 'Plots' })).data!.name).toBe('Plots');
    expect((await route.patch({ homeDocumentId: other })).status).toBe(403);
    const moved = await databases(owner)({ databaseId: id }).patch({ homeDocumentId: other });
    expect(moved.data!.homeDocumentId).toBe(other);
  });

  it('deletes a database', async () => {
    const owner = await setupOwner();
    const id = await createOn(owner, await createPage(owner));

    expect((await databases(owner)({ databaseId: id }).delete()).status).toBe(204);
    expect((await databases(owner)({ databaseId: id }).get()).status).toBe(404);
  });

  it('hides a database of another project', async () => {
    const owner = await setupOwner();
    const id = await createOn(owner, await createPage(owner));
    await createProject(owner, { key: 'OPS', name: 'Operations' });

    expect((await databases(owner, 'OPS')({ databaseId: id }).get()).status).toBe(404);
  });

  it('refuses an empty name', async () => {
    const owner = await setupOwner();
    const documentId = await createPage(owner);

    expect((await databases(owner).post({ name: '  ', documentId })).status).toBe(400);
  });

  it('creates columns and rows from a table in one go', async () => {
    const owner = await setupOwner();
    const documentId = await createPage(owner);

    const created = await databases(owner).post({
      name: 'Farms',
      documentId,
      fields: [{ name: 'Farm' }, { name: ' ' }],
      rows: [['Beyin', '2.4'], ['Eikwe']],
    });

    const [farm, second] = created.data!.fields;
    expect([farm!.name, second!.name]).toEqual(['Farm', 'Column 2']);
    expect(created.data!.rows.map((row) => row.values)).toEqual([
      { [farm!.id]: 'Beyin', [second!.id]: '2.4' },
      { [farm!.id]: 'Eikwe' },
    ]);
  });

  it('creates nothing when a row is too long for a cell', async () => {
    const owner = await setupOwner();
    const documentId = await createPage(owner);

    const created = await databases(owner).post({
      name: 'Farms',
      documentId,
      fields: [{ name: 'Farm' }],
      rows: [['x'.repeat(10_001)]],
    });

    expect(created.status).toBe(400);
    expect(await listedIds(owner)).toEqual([]);
  });

  it('refuses a role without Docs create', async () => {
    const owner = await setupOwner();
    const role = await createRole(owner, 'MKT', {
      name: 'Reader',
      permissions: { documents: { read: true } },
    });
    const reader = await addMember(owner, role.data!.id);
    const documentId = await createPage(owner);

    const created = await databases(reader.api).post({ name: 'Farms', documentId });

    expect(created.status).toBe(403);
  });
});
