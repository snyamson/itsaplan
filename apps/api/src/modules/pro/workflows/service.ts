import { createHash, randomBytes } from 'node:crypto';
import { and, asc, count, desc, eq, getTableColumns, sql } from 'drizzle-orm';
import { db, agentRun, aiAgent, issue, project, user } from '@repo/db';
import { workflow, workflowRun, workflowRunStep } from '@repo/db/schema/pro';
import { minCronIntervalSeconds, nextCronRun } from '#modules/agents/schedules/cron';
import { getTeamLimits } from '#shared/limits';
import { HttpError, iso } from '#shared/lib';
import { checkFilter, EVENT_TYPES } from '../schedules/options';
import { favoriteWorkflowIds } from './favorites';
import { assertAgents, cancelRun, startRun, type Workflow } from './engine';
import { TRIGGERS } from './model';
import type { WorkflowStep } from './steps';

const MAX_WORKFLOWS = 50;

export interface WorkflowInput {
  name: string;
  steps: WorkflowStep[];
  status: 'active' | 'paused';
  trigger: string;
  cron?: string;
  options?: Record<string, unknown>;
}

interface Scope {
  projectId: number;
  teamId: number;
  userId: string;
}

export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

function toDto(row: Workflow, webhookUrl?: string) {
  return {
    id: row.id,
    name: row.name,
    steps: row.steps as WorkflowStep[],
    status: row.status,
    trigger: row.trigger,
    cron: row.cron,
    options: row.options as Record<string, unknown>,
    nextRunAt: row.nextRunAt ? iso(row.nextRunAt) : null,
    ...(webhookUrl ? { webhookUrl } : {}),
  };
}

function newWebhook() {
  const base = process.env.API_URL;
  if (!base) throw new HttpError(500, 'API_URL is not configured');
  const token = randomBytes(32).toString('base64url');
  return {
    hash: tokenHash(token),
    url: `${base.replace(/\/+$/, '')}/hooks/workflows/${token}`,
  };
}

async function options(input: WorkflowInput, projectId: number) {
  const given = input.options ?? {};
  if (input.trigger === 'manual') return {};
  const isEvent = EVENT_TYPES.includes(input.trigger);
  if (!isEvent && Object.keys(given).some((key) => key !== 'perDay')) {
    throw new HttpError(400, 'Only an issue event takes a filter');
  }
  // Checked as a type that is not a cron schedule's, which takes no option at all.
  return checkFilter({
    type: isEvent ? input.trigger : 'webhook',
    options: given,
    projectId,
  });
}

async function cronFields(input: WorkflowInput, teamId: number) {
  if (input.trigger !== 'cron') return { cron: null, nextRunAt: null };
  const cron = input.cron?.trim();
  if (!cron) throw new HttpError(400, 'A cron expression is required');
  const nextRunAt = nextCronRun(cron);
  const { minScheduleIntervalSeconds: floor } = await getTeamLimits(teamId);
  if (floor && minCronIntervalSeconds(cron) < floor) {
    throw new HttpError(400, `It runs at most once every ${Math.ceil(floor / 60)} minutes`);
  }
  return { cron, nextRunAt };
}

async function stored(input: WorkflowInput, scope: Scope) {
  const name = input.name.trim();
  if (!name) throw new HttpError(400, 'Name is required');
  if (!TRIGGERS.includes(input.trigger)) throw new HttpError(400, 'Unknown trigger');
  const steps = input.steps.map(({ agentId, task, backTo }, index) => {
    if (!task.trim()) throw new HttpError(400, 'Every step needs a task');
    if (backTo !== undefined && (backTo >= index || input.steps[backTo]!.backTo !== undefined)) {
      throw new HttpError(400, 'A step sends work back to an earlier step that is not a review');
    }
    return { agentId, task: task.trim(), ...(backTo === undefined ? {} : { backTo }) };
  });
  await assertAgents(steps, scope.projectId, scope.userId);
  return {
    name,
    steps,
    status: input.status,
    trigger: input.trigger,
    options: await options(input, scope.projectId),
    ...(await cronFields(input, scope.teamId)),
    savedByUserId: scope.userId,
  };
}

export async function getWorkflow(projectId: number, id: number): Promise<Workflow> {
  const [row] = await db
    .select()
    .from(workflow)
    .where(and(eq(workflow.id, id), eq(workflow.projectId, projectId)));
  if (!row) throw new HttpError(404, 'Workflow not found');
  return row;
}

export async function listWorkflows(projectId: number, userId: string) {
  const rows = await db
    .select()
    .from(workflow)
    .where(eq(workflow.projectId, projectId))
    .orderBy(asc(workflow.id));
  const starred = await favoriteWorkflowIds(
    userId,
    rows.map((row) => row.id),
  );
  return rows.map((row) => ({ ...toDto(row), isFavorite: starred.has(row.id) }));
}

export async function createWorkflow(input: WorkflowInput, scope: Scope) {
  const values = await stored(input, scope);
  const [{ made }] = await db
    .select({ made: count() })
    .from(workflow)
    .where(eq(workflow.projectId, scope.projectId));
  if (made >= MAX_WORKFLOWS) {
    throw new HttpError(400, `A project holds at most ${MAX_WORKFLOWS} workflows`);
  }
  const hook = input.trigger === 'webhook' ? newWebhook() : null;
  const [row] = await db
    .insert(workflow)
    .values({ ...values, projectId: scope.projectId, webhookHash: hook?.hash })
    .returning();
  return toDto(row!, hook?.url);
}

export async function updateWorkflow(id: number, input: WorkflowInput, scope: Scope) {
  const before = await getWorkflow(scope.projectId, id);
  const values = await stored(input, scope);
  const isHook = input.trigger === 'webhook';
  const hook = isHook && !before.webhookHash ? newWebhook() : null;
  const [row] = await db
    .update(workflow)
    .set({
      ...values,
      webhookHash: isHook ? (hook?.hash ?? before.webhookHash) : null,
      updatedAt: new Date(),
    })
    .where(eq(workflow.id, id))
    .returning();
  return toDto(row!, hook?.url);
}

// A new address, which stops the old one.
export async function renewWebhook(id: number, scope: Scope) {
  const row = await getWorkflow(scope.projectId, id);
  if (row.trigger !== 'webhook') throw new HttpError(400, 'This workflow has no webhook');
  await assertAgents(row.steps as WorkflowStep[], scope.projectId, scope.userId);
  const hook = newWebhook();
  const [updated] = await db
    .update(workflow)
    .set({ webhookHash: hook.hash, savedByUserId: scope.userId, updatedAt: new Date() })
    .where(eq(workflow.id, id))
    .returning();
  return toDto(updated!, hook.url);
}

export async function deleteWorkflow(projectId: number, id: number, userId: string): Promise<void> {
  await getWorkflow(projectId, id);
  // The delete takes the runs with it, but not the agent runs they have queued.
  const going = await db
    .select({ id: workflowRun.id })
    .from(workflowRun)
    .where(and(eq(workflowRun.workflowId, id), eq(workflowRun.status, 'running')));
  for (const run of going) await cancelRun(run.id, userId);
  await db.delete(workflow).where(eq(workflow.id, id));
}

export async function issueLine(projectId: number, issueId: number) {
  const [row] = await db
    .select({
      identifier: sql<string>`${project.key} || '-' || ${issue.sequenceNumber}`,
      title: issue.title,
    })
    .from(issue)
    .innerJoin(project, eq(project.id, issue.projectId))
    .where(and(eq(issue.id, issueId), eq(issue.projectId, projectId)));
  return row ? `Work item ${row.identifier}: "${row.title}"` : null;
}

export async function runByHand(
  id: number,
  start: { issueId?: number; input?: string },
  scope: Scope,
): Promise<number> {
  const flow = await getWorkflow(scope.projectId, id);
  await assertAgents(flow.steps as WorkflowStep[], scope.projectId, scope.userId);
  let line = '';
  if (start.issueId !== undefined) {
    const found = await issueLine(scope.projectId, start.issueId);
    if (!found) throw new HttpError(400, 'Select a work item of this project');
    line = `${found}.`;
  }
  const runId = await startRun(flow, {
    trigger: 'manual',
    issueId: start.issueId,
    input: [line, start.input?.trim()].filter(Boolean).join('\n\n'),
    userId: scope.userId,
  });
  return runId!;
}

const runTokens = sql<number>`coalesce((
  select sum(coalesce(a.input_tokens, 0) + coalesce(a.output_tokens, 0))
  from workflow_run_step s join agent_run a on a.id = s.agent_run_id
  where s.run_id = "workflow_run"."id"), 0)::int`;

function selectRuns() {
  return db
    .select({ ...getTableColumns(workflowRun), startedByName: user.name, tokens: runTokens })
    .from(workflowRun)
    .innerJoin(workflow, eq(workflow.id, workflowRun.workflowId))
    .leftJoin(user, eq(user.id, workflowRun.startedByUserId));
}

type RunRow = Awaited<ReturnType<typeof selectRuns>>[number];

function runDto(row: RunRow) {
  return {
    id: row.id,
    status: row.status,
    trigger: row.trigger,
    error: row.error,
    issueId: row.issueId,
    startedByName: row.startedByName,
    tokens: row.tokens,
    createdAt: iso(row.createdAt),
    finishedAt: row.finishedAt ? iso(row.finishedAt) : null,
  };
}

export async function listRuns(
  projectId: number,
  workflowId: number,
  window: { limit: number; offset: number },
) {
  await getWorkflow(projectId, workflowId);
  const rows = await selectRuns()
    .where(eq(workflowRun.workflowId, workflowId))
    .orderBy(desc(workflowRun.id))
    .limit(window.limit)
    .offset(window.offset);
  const [{ total }] = await db
    .select({ total: count() })
    .from(workflowRun)
    .where(eq(workflowRun.workflowId, workflowId));
  return { items: rows.map(runDto), total };
}

async function findRun(projectId: number, runId: number): Promise<RunRow> {
  const [row] = await selectRuns().where(
    and(eq(workflowRun.id, runId), eq(workflow.projectId, projectId)),
  );
  if (!row) throw new HttpError(404, 'Run not found');
  return row;
}

export async function getRun(projectId: number, runId: number) {
  const run = await findRun(projectId, runId);
  const steps = await db
    .select({
      ...getTableColumns(workflowRunStep),
      agentName: user.name,
      inputTokens: agentRun.inputTokens,
      outputTokens: agentRun.outputTokens,
    })
    .from(workflowRunStep)
    .leftJoin(aiAgent, eq(aiAgent.id, workflowRunStep.agentId))
    .leftJoin(user, eq(user.id, aiAgent.userId))
    .leftJoin(agentRun, eq(agentRun.id, workflowRunStep.agentRunId))
    .where(eq(workflowRunStep.runId, runId))
    .orderBy(asc(workflowRunStep.id));
  return {
    ...runDto(run),
    steps: steps.map((step) => ({
      id: step.id,
      stepIndex: step.stepIndex,
      agentName: step.agentName,
      agentRunId: step.agentRunId,
      status: step.status,
      got: step.got,
      output: step.output,
      tokens: (step.inputTokens ?? 0) + (step.outputTokens ?? 0),
      createdAt: iso(step.createdAt),
      finishedAt: step.finishedAt ? iso(step.finishedAt) : null,
    })),
  };
}

export async function cancelWorkflowRun(projectId: number, runId: number, userId: string) {
  await findRun(projectId, runId);
  if (!(await cancelRun(runId, userId))) throw new HttpError(409, 'This run has already ended');
}
