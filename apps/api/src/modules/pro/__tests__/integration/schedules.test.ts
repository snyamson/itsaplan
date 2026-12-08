import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { eq } from 'drizzle-orm';
import { db, agentRun } from '@repo/db';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';
import { createAgent } from '#tests/helpers/agents';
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
    schedules.post({ agentId: agent.id, name: type, type, options });
  const createIssue = (input: { priority?: 'high' | 'low' } = {}) =>
    asOwner
      .projects({ projectKey: 'MKT' })
      .issues.post({ title: 'A bug', columnId: project.columns[0]!.id, ...input });
  return { asOwner, project, agent, schedule, schedules, createIssue };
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

  it('refuses a filter it cannot apply', async () => {
    const { schedule, schedules, agent } = await setup();
    for (const options of [
      { labelIds: [999_999] },
      { typeIds: [999_999] },
      { priorities: ['whenever'] },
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
