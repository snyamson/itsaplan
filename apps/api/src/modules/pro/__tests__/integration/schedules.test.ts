import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db, agentRun } from '@repo/db';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
import { startEventSchedules } from '../../schedules/events';
import { installSchedules } from '../../schedules/install';

let uninstall: () => void;

async function setup() {
  const owner = await signUpTestUser({ name: 'Owner' });
  const asOwner = authedApi(owner.cookie);
  await createProject(asOwner, { key: 'MKT', name: 'Marketing' });
  const project = (await asOwner.projects({ projectKey: 'MKT' }).get()).data!;
  const agent = (
    await createAgent(asOwner, 'MKT', { name: 'Bot', username: 'bot', kind: 'external' })
  ).data!.agent;
  const schedules = asOwner.projects({ projectKey: 'MKT' })['agent-schedules'];
  const schedule = (type: string, options: Record<string, unknown> = {}) =>
    schedules.post({
      agentId: agent.id,
      name: `${type} ${JSON.stringify(options)}`,
      type,
      options,
    });
  const createIssue = (input: { priority?: 'high' | 'low' } = {}) =>
    asOwner
      .projects({ projectKey: 'MKT' })
      .issues.post({ title: 'A bug', columnId: project.columns[0]!.id, ...input });
  return { asOwner, owner, project, agent, schedule, schedules, createIssue };
}

// No route lists a schedule's queued runs with their trigger.
const runs = (scheduleId: number) =>
  db.select().from(agentRun).where(eq(agentRun.scheduleId, scheduleId));

describe('event schedules', () => {
  beforeEach(async () => {
    await resetDb();
    uninstall = installSchedules();
  });

  afterEach(() => uninstall());

  it('starts a run when an issue is created', async () => {
    const { schedule, createIssue } = await setup();
    const created = await schedule('issue.created');
    expect(created.status).toBe(201);

    const issue = await createIssue();

    const queued = await runs(created.data!.id);
    expect(queued).toMatchObject([{ trigger: 'event', issueId: issue.data!.id }]);
    expect(queued[0]!.prompt).toContain('was created');
  });

  it('starts only for the issues its filter matches', async () => {
    const { schedule, createIssue } = await setup();
    const id = (await schedule('issue.created', { priorities: ['high'] })).data!.id;

    await createIssue({ priority: 'low' });
    const high = await createIssue({ priority: 'high' });

    expect(await runs(id)).toMatchObject([{ issueId: high.data!.id }]);
  });

  it('starts only for the issues of its sources and creators', async () => {
    const { schedule, createIssue, owner } = await setup();
    const madeHere = (await schedule('issue.created', { sources: ['none'] })).data!.id;
    const fromForm = (await schedule('issue.created', { sources: ['form', 'github'] })).data!.id;
    const byOther = (await schedule('issue.created', { creatorIds: ['someone-else'] })).data!.id;
    const byOwner = (await schedule('issue.created', { creatorIds: [owner.userId] })).data!.id;

    const issue = await createIssue();

    expect(await runs(madeHere)).toMatchObject([{ issueId: issue.data!.id }]);
    expect(await runs(byOwner)).toMatchObject([{ issueId: issue.data!.id }]);
    expect(await runs(fromForm)).toEqual([]);
    expect(await runs(byOther)).toEqual([]);
  });

  it('stops at its daily number of runs', async () => {
    const { schedule, createIssue } = await setup();
    const id = (await schedule('issue.created', { perDay: 2 })).data!.id;

    for (let i = 0; i < 4; i++) await createIssue();

    expect(await runs(id)).toHaveLength(2);
  });

  it('starts on a comment', async () => {
    const { asOwner, schedule, createIssue } = await setup();
    const id = (await schedule('comment.created')).data!.id;
    const issue = await createIssue();

    await asOwner.issues({ issueId: issue.data!.id }).comments.post({ body: 'Any news?' });

    const queued = await runs(id);
    expect(queued).toHaveLength(1);
    expect(queued[0]!.prompt).toContain('got a comment from Owner');
  });

  it('starts when one of its labels is added, and not for another', async () => {
    const { asOwner, schedule, createIssue } = await setup();
    const labels = asOwner.projects({ projectKey: 'MKT' }).labels;
    const bug = (await labels.post({ name: 'bug', color: '#ff0000' })).data!;
    const other = (await labels.post({ name: 'other', color: '#00ff00' })).data!;
    const id = (await schedule('issue.label_added', { labelIds: [bug.id] })).data!.id;
    const issueId = (await createIssue()).data!.id;

    await asOwner.issues({ issueId }).patch({ labelIds: [other.id] });
    expect(await runs(id)).toHaveLength(0);
    await asOwner.issues({ issueId }).patch({ labelIds: [other.id, bug.id] });

    expect(await runs(id)).toHaveLength(1);
  });

  it('starts no run on a comment from someone without an account', async () => {
    const { project, schedule, createIssue } = await setup();
    const id = (await schedule('comment.created')).data!.id;
    const issueId = (await createIssue()).data!.id;

    // Only a synced repository writes such a comment.
    await startEventSchedules({
      projectId: project.project.id,
      type: 'comment.created',
      actor: null,
      load: async () => [{ issueId, actorUserId: null, actorName: 'Stranger' }],
    });

    expect(await runs(id)).toHaveLength(0);
  });

  it('starts when an issue is assigned, not when it is created assigned', async () => {
    const { asOwner, owner, project, schedule } = await setup();
    const id = (await schedule('issue.assigned')).data!.id;
    const issues = asOwner.projects({ projectKey: 'MKT' }).issues;
    const columnId = project.columns[0]!.id;
    await issues.post({ title: 'Born assigned', columnId, assigneeUserId: owner.userId });
    expect(await runs(id)).toHaveLength(0);
    const issueId = (await issues.post({ title: 'Later', columnId })).data!.id;

    await asOwner.issues({ issueId }).patch({ assigneeUserId: owner.userId });

    expect(await runs(id)).toMatchObject([{ issueId }]);
  });

  it('filters the issues of a status schedule too', async () => {
    const { asOwner, agent, project, schedules, createIssue } = await setup();
    const target = project.columns[1]!.id;
    const created = await schedules.post({
      agentId: agent.id,
      name: 'Review',
      type: 'status',
      columnId: target,
      options: { priorities: ['high'] },
    });
    const low = (await createIssue({ priority: 'low' })).data!.id;
    const high = (await createIssue({ priority: 'high' })).data!.id;

    for (const issueId of [low, high])
      await asOwner.issues({ issueId }).patch({ columnId: target });

    expect(await runs(created.data!.id)).toMatchObject([{ issueId: high }]);
  });

  it("points a copied schedule's filter at the copy's labels", async () => {
    const { asOwner, schedule } = await setup();
    const source = asOwner.projects({ projectKey: 'MKT' });
    const bug = (await source.labels.post({ name: 'bug', color: '#ff0000' })).data!;
    await schedule('issue.label_added', { labelIds: [bug.id] });

    const copied = await source.copy.post({
      key: 'DST',
      name: 'Destination',
      include: { labels: true, agents: true, schedules: true },
    });
    expect(copied.status).toBe(201);

    const copy = asOwner.projects({ projectKey: 'DST' });
    const label = (await copy.get()).data!.labels.find((one) => one.name === 'bug')!;
    const found = (await copy['agent-schedules'].get({ query: {} })).data!.items;
    expect(label.id).not.toBe(bug.id);
    expect(found).toMatchObject([{ type: 'issue.label_added', options: { labelIds: [label.id] } }]);
  });

  it('refuses a filter it cannot apply', async () => {
    const { schedule, schedules, agent } = await setup();
    for (const options of [
      { labelIds: [999_999] },
      { typeIds: [999_999] },
      { priorities: ['whenever'] },
      { sources: 'form' },
      { creatorIds: [7] },
      { perDay: 0 },
      { perDay: 501 },
      { colour: 'red' },
    ]) {
      expect((await schedule('issue.created', options)).status).toBe(400);
    }
    const cron = await schedules.post({
      agentId: agent.id,
      name: 'Daily',
      cron: '0 9 * * *',
      prompt: 'Report',
      options: { perDay: 5 },
    });
    expect(cron.status).toBe(400);
  });
});
