import { beforeEach, describe, expect, it } from 'bun:test';
import { db } from '@repo/db';
import { docDatabaseRow } from '@repo/db/schema/pro';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

async function setup() {
  const owner = await signUpTestUser();
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const project = api.projects({ projectKey: 'MKT' });
  const documentId = (await project.documents.post({})).data!.id;
  const created = (await project.databases.post({ name: 'Big', documentId })).data!;
  const route = project.databases({ databaseId: created.id });
  for (let i = 2; i <= 12; i += 1) await route.fields.post({ name: `c${i}`, type: 'text' });
  const fields = (await route.get()).data!.fields.map((field) => String(field.id));
  return { project, documentId, databaseId: created.id, route, fields };
}

const cells = (fields: string[], count: number) =>
  Object.fromEntries(fields.slice(0, count).map((id) => [id, 'x'.repeat(10_000)]));

describe('docs database size', () => {
  beforeEach(resetDb);

  it('takes a row under 100 KB and refuses one over it', async () => {
    const { route, fields } = await setup();

    expect((await route.rows.post({ values: cells(fields, 9) })).status).toBe(201);
    expect((await route.rows.post({ values: cells(fields, 11) })).status).toBe(400);
  });

  it('refuses a write that grows a row past the limit and leaves the row as it was', async () => {
    const { route, fields } = await setup();
    const row = (await route.rows.post({ values: cells(fields, 9) })).data!;

    const grown = await route
      .rows({ rowId: row.id })
      .patch({ values: { [fields[10]!]: 'y'.repeat(10_000), [fields[11]!]: 'y'.repeat(10_000) } });

    expect(grown.status).toBe(400);
    expect((await route.get()).data!.rows[0]!.values).toEqual(row.values);
  });

  it('refuses writes once the database holds 10 MB, and still lets cells be emptied', async () => {
    const { databaseId, route, fields } = await setup();
    // Filled directly: reaching the limit through the API would take a hundred requests.
    await db.insert(docDatabaseRow).values(
      Array.from({ length: 111 }, (_, index) => ({
        databaseId,
        position: index + 1,
        values: cells(fields, 9),
      })),
    );
    const first = (await route.get()).data!.rows[0]!;

    expect((await route.rows.post({ values: cells(fields, 9) })).status).toBe(400);
    expect(
      (await route.rows({ rowId: first.id }).patch({ values: { [fields[0]!]: null } })).status,
    ).toBe(200);
  });

  it('refuses a table too big to turn into a database', async () => {
    const { project, documentId } = await setup();
    const row = Array.from({ length: 10 }, () => 'x'.repeat(10_000));

    const created = await project.databases.post({
      name: 'Huge',
      documentId,
      fields: Array.from({ length: 10 }, (_, i) => ({ name: `c${i}` })),
      rows: Array.from({ length: 110 }, () => row),
    });

    expect(created.status).toBe(400);
  });
});
