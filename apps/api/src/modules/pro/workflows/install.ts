import { and, eq } from 'drizzle-orm';
import { db } from '@repo/db';
import { workflowRunStep } from '@repo/db/schema/pro';
import { setRunAdmission, type RunForAdmission } from '#modules/agents/core/run-admission';
import { setFavoriteKinds } from '#modules/favorites/extension';
import { isProjectLocked } from '#shared/workspace-locks';
import { onProjectEvent } from '#modules/webhooks/emit';
import { workflowFavorites } from './favorites';
import { onWorkflowEvent, tickWorkflows } from './triggers';

const TICK_MS = 30_000;

// Seconds a step of a workflow run waits to be claimed again while its workspace is locked.
const LOCKED_WAIT_SECONDS = 60;

// A step of a workflow run is not started in a locked workspace; it waits there and goes on
// once the workspace is open, as the run's start does.
export async function stepAdmission(run: RunForAdmission): Promise<number> {
  if (!(await isProjectLocked(run.projectId))) return 0;
  const [step] = await db
    .select({ id: workflowRunStep.runId })
    .from(workflowRunStep)
    .where(and(eq(workflowRunStep.agentRunId, run.id), eq(workflowRunStep.status, 'running')))
    .limit(1);
  return step ? LOCKED_WAIT_SECONDS : 0;
}

// Returns the call that stops workflows from starting and moving on.
export function installWorkflows(): () => void {
  setFavoriteKinds([workflowFavorites]);
  setRunAdmission(stepAdmission);
  const stop = onProjectEvent(onWorkflowEvent);
  return () => {
    stop();
    setFavoriteKinds();
    setRunAdmission();
  };
}

// The cron starts, and the catch-up of runs whose end went unannounced.
export function startWorkflowTimer(): void {
  setInterval(() => {
    tickWorkflows().catch((error) => console.error('[workflows] tick failed:', error));
  }, TICK_MS).unref();
}
