import { beforeEach, describe, expect, it } from 'bun:test';
import { db } from '@repo/db';
import { docDatabaseRow } from '@repo/db/schema/pro';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

async function join(owner: ReturnType<typeof authedApi>, user: { email: string; cookie: string }) {
  const invite = await owner
    .projects({ projectKey: 'MKT' })
    .invites.post({ email: user.email, role: 'member' });
  await authedApi(user.cookie).invites({ token: invite.data!.token }).accept.post();
}

async function setup(isPrivate = false) {
  const owner = await signUpTestUser();
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const project = api.projects({ projectKey: 'MKT' });
  const page = await project.documents.post({ isPrivate });
  const created = await project.databases.post({ name: 'Farms', documentId: page.data!.id });
  const route = project.databases({ databaseId: created.data!.id });
  return {
    api,
    owner,
    route,
    id: created.data!.id,
    documentId: page.data!.id,
    nameField: created.data!.fields[0]!.id,
  };
}

type Route = Awaited<ReturnType<typeof setup>>['route'];

async function addField(route: Route, type: string, options?: { name: string }[]) {
  const added = await route.fields.post({ name: type, type: type as 'text', options });
  expect(added.status).toBe(201);
  return added.data!.fields.at(-1)!;
}

const rowsOf = async (route: Route) => (await route.get()).data!.rows;

describe('docs database columns and rows', () => {
  beforeEach(resetDb);

  it('adds, edits and deletes a row', async () => {
    const { route, nameField } = await setup();

    const added = await route.rows.post({ values: { [nameField]: 'Beyin' } });
    expect(added.status).toBe(201);
    const rowId = added.data!.id;
    const edited = await route.rows({ rowId }).patch({ values: { [nameField]: 'Kofi' } });
    expect(edited.data!.values).toEqual({ [nameField]: 'Kofi' });

    expect((await route.rows({ rowId }).delete()).status).toBe(204);
    expect(await rowsOf(route)).toEqual([]);
  });

  it('merges cells written at the same time, and empties a cell', async () => {
    const { route, nameField } = await setup();
    const number = await addField(route, 'number');
    const rowId = (await route.rows.post({})).data!.id;

    await Promise.all([
      route.rows({ rowId }).patch({ values: { [nameField]: 'Plot' } }),
      route.rows({ rowId }).patch({ values: { [number.id]: 2.5 } }),
    ]);
    expect((await rowsOf(route))[0]!.values).toEqual({ [nameField]: 'Plot', [number.id]: 2.5 });

    await route.rows({ rowId }).patch({ values: { [nameField]: null } });
    expect((await rowsOf(route))[0]!.values).toEqual({ [number.id]: 2.5 });
  });

  it('refuses a value that does not fit its column, or an unknown column', async () => {
    const { route } = await setup();
    const date = await addField(route, 'date');

    expect((await route.rows.post({ values: { [date.id]: '2026-02-30' } })).status).toBe(400);
    expect((await route.rows.post({ values: { '999999': 'x' } })).status).toBe(400);
  });

  it('keeps a member cell to project members', async () => {
    const { api, route, owner } = await setup();
    const member = await addField(route, 'member');
    const outsider = await signUpTestUser();

    expect((await route.rows.post({ values: { [member.id]: owner.userId } })).status).toBe(201);
    expect((await route.rows.post({ values: { [member.id]: outsider.userId } })).status).toBe(400);
    await join(api, outsider);
    expect((await route.rows.post({ values: { [member.id]: outsider.userId } })).status).toBe(201);
  });

  it('drops a removed option from the rows that had it', async () => {
    const { route } = await setup();
    const select = await addField(route, 'select', [{ name: 'New' }, { name: 'Done' }]);
    const tags = await addField(route, 'multi_select', [{ name: 'A' }, { name: 'B' }]);
    const [fresh, done] = select.options;
    const [a, b] = tags.options;
    await route.rows.post({ values: { [select.id]: fresh!.id, [tags.id]: [a!.id, b!.id] } });

    await route.fields({ fieldId: select.id }).patch({ options: [done!] });
    await route.fields({ fieldId: tags.id }).patch({ options: [b!] });

    expect((await rowsOf(route))[0]!.values).toEqual({ [tags.id]: [b!.id] });
  });

  it("removes a deleted column's cells and keeps the last column", async () => {
    const { route, nameField } = await setup();
    const number = await addField(route, 'number');
    await route.rows.post({ values: { [nameField]: 'Plot', [number.id]: 1 } });

    expect((await route.fields({ fieldId: number.id }).delete()).status).toBe(204);
    expect((await rowsOf(route))[0]!.values).toEqual({ [nameField]: 'Plot' });
    expect((await route.fields({ fieldId: nameField }).delete()).status).toBe(400);
  });

  it('refuses the 51st column', async () => {
    const { route } = await setup();
    for (let i = 0; i < 49; i += 1) await addField(route, 'text');

    expect((await route.fields.post({ name: 'More', type: 'text' })).status).toBe(400);
  });

  it('reads 5,000 rows and refuses one more', async () => {
    const { route, id, nameField } = await setup();
    await db.insert(docDatabaseRow).values(
      Array.from({ length: 5000 }, (_, i) => ({
        databaseId: id,
        values: { [nameField]: `Row ${i}` },
        position: i + 1,
      })),
    );

    expect((await rowsOf(route)).length).toBe(5000);
    expect((await route.rows.post({})).status).toBe(400);
  });

  it('refuses writes to a database the member cannot open', async () => {
    const { api, route, id, nameField } = await setup(true);
    const user = await signUpTestUser();
    await join(api, user);
    const theirs = authedApi(user.cookie)
      .projects({ projectKey: 'MKT' })
      .databases({ databaseId: id });
    const rowId = (await route.rows.post({})).data!.id;

    expect((await theirs.rows.post({})).status).toBe(404);
    expect((await theirs.rows({ rowId }).patch({ values: { [nameField]: 'x' } })).status).toBe(404);
    expect((await theirs.fields.post({ name: 'x', type: 'text' })).status).toBe(404);
  });
});
