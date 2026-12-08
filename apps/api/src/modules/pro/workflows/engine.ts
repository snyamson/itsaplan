import { and, count, desc, eq, gt, isNull, ne, sql } from 'drizzle-orm';
import { db, agentRun, issue, project, type DbExecutor } from '@repo/db';
import { workflow, workflowRun, workflowRunStep } from '@repo/db/schema/pro';
import { agentWorksInProject, canTriggerAgent } from '#modules/agents/core/service';
import { enqueueAgentRun } from '#modules/agents/core/run-queue';
import { cancelAgentRun } from '#modules/agents/queue/service';
import { HttpError } from '#shared/lib';
import { DEFAULT_PER_DAY, type ScheduleFilter } from '../schedules/options';
import {
  MAX_AGENT_RUNS,
  MAX_SEND_BACKS,
  readVerdict,
  stepPrompt,
  type Handoff,
  type WorkflowStep,
} from './steps';

export type Workflow = typeof workflow.$inferSelect;
type Run = typeof workflowRun.$inferSelect;
type RunStep = typeof workflowRunStep.$inferSelect;

export interface Start {
  trigger: string;
  issueId?: number | null;
  input?: string;
  // The member who started it by hand.
  userId?: string;
}

const CAP_LOCK_NS = 8261;

export async function assertAgents(
  steps: WorkflowStep[],
  projectId: number,
  userId: string,
): Promise<void> {
  for (const { agentId } of steps) {
    if (!(await agentWorksInProject(agentId, projectId))) {
      throw new HttpError(400, 'Select agents that work in this project');
    }
    if (!(await canTriggerAgent(agentId, userId))) {
      throw new HttpError(403, 'One of the agents only takes tasks from its owner');
    }
  }
}

async function finish(tx: DbExecutor, runId: number, status: string, error?: string) {
  await tx
    .update(workflowRun)
    .set({ status, error: error ?? null, finishedAt: new Date() })
    .where(eq(workflowRun.id, runId));
}

// Why the step cannot be given to its agent now, which may have changed since the save.
async function blocked(tx: DbExecutor, flow: Workflow, run: Run, step: WorkflowStep) {
  const userId = run.startedByUserId ?? flow.savedByUserId;
  if (!userId) return 'Whoever last saved the workflow is gone. Save it again.';
  const [home] = await tx
    .select({ archivedAt: project.archivedAt })
    .from(project)
    .where(eq(project.id, flow.projectId));
  if (home?.archivedAt) return 'The project is archived';
  try {
    await assertAgents([step], flow.projectId, userId);
  } catch (error) {
    if (error instanceof HttpError) return error.message;
    throw error;
  }
  if (run.issueId != null) {
    const [row] = await tx
      .select({ projectId: issue.projectId })
      .from(issue)
      .where(eq(issue.id, run.issueId));
    if (row?.projectId !== flow.projectId) return 'The work item left the project';
  }
  return null;
}

async function queueStep(
  tx: DbExecutor,
  flow: Workflow,
  run: Run,
  index: number,
  handoff: Handoff,
  fixing = false,
): Promise<void> {
  const step = (run.steps as WorkflowStep[])[index]!;
  const [{ made }] = await tx
    .select({ made: count() })
    .from(workflowRunStep)
    .where(eq(workflowRunStep.runId, run.id));
  if (made >= MAX_AGENT_RUNS) return finish(tx, run.id, 'failed', 'Too many rounds');
  const why = await blocked(tx, flow, run, step);
  if (why) return finish(tx, run.id, 'failed', why);

  const got = stepPrompt(step, { ...handoff, input: run.input }, fixing);
  const agentRunId = await enqueueAgentRun(
    {
      agentId: step.agentId,
      projectId: flow.projectId,
      issueId: run.issueId,
      sourceActivityId: null,
      requestedByUserId: run.startedByUserId,
      startedByUserId: run.startedByUserId,
      prompt: got,
      trigger: 'event',
    },
    tx,
  );
  await tx
    .insert(workflowRunStep)
    .values({ runId: run.id, stepIndex: index, agentId: step.agentId, agentRunId, got });
}

// The automatic runs a workflow may start in 24 hours. A cron one has its times to go by,
// so it has a number only when one is set.
function dailyNumber(flow: Workflow, trigger: string): number | null {
  const { perDay } = flow.options as ScheduleFilter;
  return perDay ?? (trigger === 'cron' ? null : DEFAULT_PER_DAY);
}

// Null when an automatic start is over the workflow's number for the last 24 hours.
export async function startRun(flow: Workflow, start: Start): Promise<number | null> {
  return db.transaction(async (tx) => {
    const cap = start.trigger === 'manual' ? null : dailyNumber(flow, start.trigger);
    if (cap !== null) {
      await tx.execute(sql`select pg_advisory_xact_lock(${CAP_LOCK_NS}, ${flow.id})`);
      const [{ runs }] = await tx
        .select({ runs: count() })
        .from(workflowRun)
        .where(
          and(
            eq(workflowRun.workflowId, flow.id),
            ne(workflowRun.trigger, 'manual'),
            gt(workflowRun.createdAt, sql`now() - interval '24 hours'`),
          ),
        );
      if (runs >= cap) return null;
    }
    const [run] = await tx
      .insert(workflowRun)
      .values({
        workflowId: flow.id,
        trigger: start.trigger,
        steps: flow.steps,
        issueId: start.issueId ?? null,
        input: start.input ?? '',
        startedByUserId: start.userId ?? null,
      })
      .returning();
    await queueStep(tx, flow, run!, 0, {});
    return run!.id;
  });
}

// The latest finished result of a step of the run.
async function resultOf(tx: DbExecutor, runId: number, index: number): Promise<string> {
  const [row] = await tx
    .select({ output: workflowRunStep.output })
    .from(workflowRunStep)
    .where(
      and(
        eq(workflowRunStep.runId, runId),
        eq(workflowRunStep.stepIndex, index),
        eq(workflowRunStep.status, 'success'),
      ),
    )
    .orderBy(desc(workflowRunStep.id))
    .limit(1);
  return row?.output ?? '';
}

async function setStepStatus(tx: DbExecutor, id: number, status: string) {
  await tx.update(workflowRunStep).set({ status }).where(eq(workflowRunStep.id, id));
}

// What follows a step whose agent run succeeded.
async function proceed(tx: DbExecutor, flow: Workflow, run: Run, done: RunStep): Promise<void> {
  const steps = run.steps as WorkflowStep[];
  const index = done.stepIndex;
  const output = done.output ?? '';
  const next = index + 1;
  const backTo = steps[index]!.backTo;

  if (backTo === undefined) {
    if (next === steps.length) return finish(tx, run.id, 'success');
    return queueStep(tx, flow, run, next, { work: output });
  }

  const verdict = readVerdict(output);
  if (!verdict) {
    await setStepStatus(tx, done.id, 'failed');
    return finish(tx, run.id, 'failed', 'The reviewer gave no APPROVE or SEND BACK line');
  }
  if (verdict.approved) {
    if (next === steps.length) return finish(tx, run.id, 'success');
    // The next step works on what was approved, not on the verdict.
    let producer = index - 1;
    while (steps[producer]!.backTo !== undefined) producer--;
    const work = await resultOf(tx, run.id, producer);
    return queueStep(tx, flow, run, next, { work, notes: verdict.notes });
  }

  await setStepStatus(tx, done.id, 'sent_back');
  const [{ rounds }] = await tx
    .select({ rounds: count() })
    .from(workflowRunStep)
    .where(
      and(
        eq(workflowRunStep.runId, run.id),
        eq(workflowRunStep.stepIndex, index),
        eq(workflowRunStep.status, 'sent_back'),
      ),
    );
  if (rounds > MAX_SEND_BACKS) {
    return finish(tx, run.id, 'failed', `Sent back more than ${MAX_SEND_BACKS} times`);
  }
  const work = await resultOf(tx, run.id, backTo);
  return queueStep(tx, flow, run, backTo, { work, notes: verdict.notes }, true);
}

// Moves the workflow on once the agent run of a step has ended. Safe to call again: only
// the call that takes the step out of 'running' goes on.
export async function advance(agentRunId: number): Promise<void> {
  const [ended] = await db.select().from(agentRun).where(eq(agentRun.id, agentRunId));
  if (!ended || ended.status === 'pending') return;
  const ofStep = and(
    eq(workflowRunStep.agentRunId, agentRunId),
    eq(workflowRunStep.status, 'running'),
  );
  await db.transaction(async (tx) => {
    const [found] = await tx
      .select({ runId: workflowRunStep.runId })
      .from(workflowRunStep)
      .where(ofStep);
    if (!found) return;
    // The run is locked before its step, the order a cancel takes them in, so a cancel
    // cannot land between this step ending and the next being queued.
    const [row] = await tx
      .select()
      .from(workflowRun)
      .innerJoin(workflow, eq(workflow.id, workflowRun.workflowId))
      .where(and(eq(workflowRun.id, found.runId), eq(workflowRun.status, 'running')))
      .for('update', { of: workflowRun });
    const [step] = await tx
      .update(workflowRunStep)
      .set({ status: ended.status, output: ended.output, finishedAt: new Date() })
      .where(ofStep)
      .returning();
    if (!step) return;
    if (!row) return;
    if (ended.status !== 'success') {
      return finish(tx, step.runId, ended.status, ended.lastError ?? undefined);
    }
    await proceed(tx, row.workflow, row.workflow_run, step);
  });
}

// Catches up with agent runs whose end was never announced: one deleted with its agent or
// issue, or one that ended as the api stopped.
export async function reconcile(): Promise<void> {
  const lost = await db
    .update(workflowRunStep)
    .set({ status: 'failed', finishedAt: new Date() })
    .where(and(eq(workflowRunStep.status, 'running'), isNull(workflowRunStep.agentRunId)))
    .returning({ runId: workflowRunStep.runId });
  for (const { runId } of lost) await finish(db, runId, 'failed', 'The agent run was deleted');

  const missed = await db
    .select({ agentRunId: agentRun.id })
    .from(workflowRunStep)
    .innerJoin(agentRun, eq(agentRun.id, workflowRunStep.agentRunId))
    .where(and(eq(workflowRunStep.status, 'running'), ne(agentRun.status, 'pending')));
  for (const { agentRunId } of missed) {
    // One that cannot move on must not hold back the rest.
    await advance(agentRunId).catch((error) => console.error('[workflows] advance failed:', error));
  }
}

export async function cancelRun(runId: number, userId: string): Promise<boolean> {
  const steps = await db.transaction(async (tx) => {
    const canceled = await tx
      .update(workflowRun)
      .set({ status: 'canceled', finishedAt: new Date() })
      .where(and(eq(workflowRun.id, runId), eq(workflowRun.status, 'running')))
      .returning({ id: workflowRun.id });
    if (canceled.length === 0) return null;
    return tx
      .update(workflowRunStep)
      .set({ status: 'canceled', finishedAt: new Date() })
      .where(and(eq(workflowRunStep.runId, runId), eq(workflowRunStep.status, 'running')))
      .returning({ agentRunId: workflowRunStep.agentRunId });
  });
  if (!steps) return false;
  for (const { agentRunId } of steps) {
    if (agentRunId != null) await cancelAgentRun(agentRunId, userId);
  }
  return true;
}
