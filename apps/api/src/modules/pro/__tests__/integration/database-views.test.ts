import { beforeEach, describe, expect, it } from 'bun:test';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

async function setup() {
  const owner = await signUpTestUser();
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const project = api.projects({ projectKey: 'MKT' });
  const documentId = (await project.documents.post({})).data!.id;
  const created = await project.databases.post({ name: 'Farms', documentId });
  const route = project.databases({ databaseId: created.data!.id });
  return { api, project, documentId, route, nameField: created.data!.fields[0]!.id };
}

describe('docs database views', () => {
  beforeEach(resetDb);

  it('adds, changes and deletes a view with its filters and sorting', async () => {
    const { route, nameField } = await setup();

    const added = await route.views.post({ name: 'Board', type: 'kanban' });
    expect(added.status).toBe(201);
    expect(added.data).toMatchObject({ name: 'Board', type: 'kanban', config: {}, position: 1 });
    const viewId = added.data!.id;
    const config = {
      filters: [{ fieldId: nameField, op: 'contains' as const, value: 'be' }],
      sorts: [{ fieldId: nameField, direction: 'desc' as const }],
      groupFieldId: nameField,
    };
    const changed = await route.views({ viewId }).patch({ name: 'By stage', config });
    expect(changed.data).toMatchObject({ name: 'By stage', config });
    expect((await route.get()).data!.views).toHaveLength(1);

    expect((await route.views({ viewId }).delete()).status).toBe(204);
    expect((await route.get()).data!.views).toEqual([]);
  });

  it('refuses an unknown type and a filter on another database', async () => {
    const { route } = await setup();

    expect((await route.views.post({ name: 'x', type: 'gantt' as 'table' })).status).toBe(400);
    const bad = await route.views.post({
      name: 'x',
      type: 'table',
      config: { sorts: [{ fieldId: 999999, direction: 'asc' }] },
    });
    expect(bad.status).toBe(400);
  });

  it('refuses the 31st view', async () => {
    const { route } = await setup();
    for (let i = 0; i < 30; i += 1) await route.views.post({ name: `v${i}`, type: 'table' });

    expect((await route.views.post({ name: 'more', type: 'list' })).status).toBe(400);
  });

  it('forgets a deleted column in its views', async () => {
    const { route } = await setup();
    const date = (await route.fields.post({ name: 'When', type: 'date' })).data!.fields.at(-1)!;
    const viewId = (
      await route.views.post({
        name: 'Calendar',
        type: 'calendar',
        config: { dateFieldId: date.id, sorts: [{ fieldId: date.id, direction: 'asc' }] },
      })
    ).data!.id;

    await route.fields({ fieldId: date.id }).delete();

    const view = (await route.get()).data!.views.find((v) => v.id === viewId)!;
    expect(view.config).toEqual({ sorts: [] });
  });

  it('hides the views of a private database from another member', async () => {
    const { api, project } = await setup();
    const documentId = (await project.documents.post({ isPrivate: true })).data!.id;
    const databaseId = (await project.databases.post({ name: 'Mine', documentId })).data!.id;
    const mine = project.databases({ databaseId });
    const viewId = (await mine.views.post({ name: 'v', type: 'list' })).data!.id;
    const member = await signUpTestUser();
    const invite = await api
      .projects({ projectKey: 'MKT' })
      .invites.post({ email: member.email, role: 'member' });
    const theirApi = authedApi(member.cookie);
    await theirApi.invites({ token: invite.data!.token }).accept.post();
    const theirs = theirApi.projects({ projectKey: 'MKT' }).databases({ databaseId });

    expect((await theirs.views.post({ name: 'x', type: 'list' })).status).toBe(404);
    expect((await theirs.views({ viewId }).patch({ name: 'x' })).status).toBe(404);
    expect((await theirs.views({ viewId }).delete()).status).toBe(404);
  });

  it('keeps a view id on the page block', async () => {
    const { project, documentId } = await setup();
    const page = project.documents({ documentId });
    const { version } = (await page.get()).data!;

    const saved = await page.patch({
      version,
      contentJson: {
        type: 'doc',
        content: [{ type: 'database', attrs: { databaseId: 1, viewId: 2 } }],
      },
      content: '',
    });

    expect(saved.status).toBe(200);
  });
});
