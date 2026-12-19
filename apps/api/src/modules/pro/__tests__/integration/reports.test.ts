import { beforeEach, describe, expect, it } from 'bun:test';
import { db, issueStatus } from '@repo/db';
import { eq } from 'drizzle-orm';
import { authedApi, createProject, type Api } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

const DAY_MS = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY_MS);
const today = () => new Date().toISOString().slice(0, 10);

const project = (api: Api) => api.projects({ projectKey: 'MKT' });

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const api = authedApi(owner.cookie);
  await createProject(api, { key: 'MKT', name: 'Marketing' });
  const columns = (await project(api).get()).data!.columns;
  const of = (stateType: string) => columns.find((c) => c.stateType === stateType)!;
  return { owner, api, todo: of('unstarted'), progress: of('started'), done: of('completed') };
}

// No route moves an issue through columns in the past, so its stretches are written directly.
async function stretches(issueId: number, list: [number, string, Date][]) {
  await db.delete(issueStatus).where(eq(issueStatus.issueId, issueId));
  await db.insert(issueStatus).values(
    list.map(([columnId, stateType, enteredAt], k) => ({
      issueId,
      columnId,
      stateType,
      enteredAt,
      leftAt: list[k + 1]?.[2] ?? null,
    })),
  );
}

describe('project time report', () => {
  beforeEach(resetDb);

  it('reads the time in columns of recently completed issues and the time logged', async () => {
    const { api, todo, progress, done } = await setup();
    const made = await project(api).issues.post({ title: 'Ship it', columnId: todo.id });
    const issueId = made.data!.id;
    await stretches(issueId, [
      [todo.id, 'unstarted', ago(6)],
      [progress.id, 'started', ago(4)],
      [done.id, 'completed', ago(2)],
    ]);
    await api.issues({ issueId }).worklogs.post({ minutes: 90, spentOn: today() });

    const res = await project(api).reports.time.get({ query: { days: 30 } });

    expect(res.status).toBe(200);
    expect(res.data).toMatchObject({
      days: 30,
      completed: 1,
      logged: [{ name: 'Owner', minutes: 90 }],
    });
    expect(res.data!.cycleTimeDays).toBeCloseTo(2, 0);
    expect(res.data!.columns).toMatchObject([{ columnId: progress.id }]);
    expect(res.data!.columns[0]!.days).toBeCloseTo(2, 0);
  });

  it('leaves out issues completed before the window and answers an empty project', async () => {
    const { api, todo, progress, done } = await setup();
    const empty = await project(api).reports.time.get({ query: {} });
    expect(empty.data).toMatchObject({
      days: 30,
      completed: 0,
      cycleTimeDays: null,
      columns: [],
      logged: [],
    });

    const made = await project(api).issues.post({ title: 'Old', columnId: todo.id });
    await stretches(made.data!.id, [
      [todo.id, 'unstarted', ago(60)],
      [progress.id, 'started', ago(58)],
      [done.id, 'completed', ago(50)],
    ]);
    const res = await project(api).reports.time.get({ query: { days: 30 } });
    expect(res.data!.completed).toBe(0);
  });

  it('takes a window of 7 to 365 days and refuses a person outside the project', async () => {
    const { api } = await setup();
    const read = (days: number) => project(api).reports.time.get({ query: { days } });
    expect([(await read(6)).status, (await read(366)).status]).toEqual([400, 400]);
    expect([(await read(7)).status, (await read(365)).status]).toEqual([200, 200]);

    const stranger = await signUpTestUser({ name: 'Stranger' });
    const res = await project(authedApi(stranger.cookie)).reports.time.get({ query: {} });
    expect(res.status).toBe(403);
  });
});

describe('workspace comparison', () => {
  beforeEach(resetDb);

  it('sets the projects of a workspace side by side and counts the sources', async () => {
    const { api, todo, progress } = await setup();
    await createProject(api, { key: 'OPS', name: 'Operations' });
    const workspaceId = (await api.workspaces.get()).data![0]!.id;
    await project(api).issues.post({ title: 'One', columnId: todo.id });
    await project(api).issues.post({ title: 'Two', columnId: progress.id });

    const res = await api.workspaces({ workspaceId }).reports.compare.get({ query: {} });

    expect(res.status).toBe(200);
    const byKey = Object.fromEntries(res.data!.projects.map((row) => [row.key, row]));
    expect(byKey.MKT).toMatchObject({ open: 2, inProgress: 1, created: 2 });
    expect(byKey.OPS).toMatchObject({ open: 0, inProgress: 0 });
    expect(res.data!.sources).toEqual([{ source: null, issues: 2 }]);

    const formed = await api
      .workspaces({ workspaceId })
      .reports.compare.get({ query: { source: 'form' } });
    expect(formed.data!.projects.every((row) => row.open === 0)).toBe(true);
    const made = await api
      .workspaces({ workspaceId })
      .reports.compare.get({ query: { source: 'none' } });
    expect(made.data!.projects.find((row) => row.key === 'MKT')!.open).toBe(2);
  });

  it('shows nothing of a workspace to someone outside it', async () => {
    const { api } = await setup();
    const workspaceId = (await api.workspaces.get()).data![0]!.id;
    const other = authedApi((await signUpTestUser({ name: 'Other' })).cookie);

    const res = await other.workspaces({ workspaceId }).reports.compare.get({ query: {} });

    expect(res.data).toEqual({ days: 30, projects: [], sources: [] });
  });
});
