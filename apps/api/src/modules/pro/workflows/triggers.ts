import { and, eq, isNull, lte } from 'drizzle-orm';
import { db, project } from '@repo/db';
import { workflow } from '@repo/db/schema/pro';
import { nextCronRun } from '#modules/agents/schedules/cron';
import { isProjectLocked, outsideLockedWorkspaces } from '#shared/workspace-locks';
import type { ProjectEvent } from '#modules/webhooks/emit';
import { happenings, scheduleType, wantsLabels } from '../schedules/events';
import { matching } from '../schedules/filter';
import type { ScheduleFilter } from '../schedules/options';
import { advance, reconcile, startRun } from './engine';
import { issueLine } from './service';

async function startOnIssueEvent(event: ProjectEvent): Promise<void> {
  const type = scheduleType(event);
  // As a schedule's: what happens while the workspace is locked starts nothing.
  if (!type || (await isProjectLocked(event.projectId))) return;
  const flows = await db
    .select()
    .from(workflow)
    .where(
      and(
        eq(workflow.projectId, event.projectId),
        eq(workflow.trigger, type),
        eq(workflow.status, 'active'),
      ),
    );
  if (flows.length === 0) return;

  for (const { issueId, text, labelIds } of await happenings(type, event)) {
    const line = await issueLine(event.projectId, issueId);
    if (!line) continue;
    for (const flow of flows) {
      const filter = flow.options as ScheduleFilter;
      if (!wantsLabels(filter, labelIds)) continue;
      // The labels of a 'label added' filter name the added one, checked above.
      const rest = labelIds ? { ...filter, labelIds: [] } : filter;
      if ((await matching(rest, [issueId])).length === 0) continue;
      await startRun(flow, { trigger: type, issueId, input: `${line} ${text}.` });
    }
  }
}

export async function onWorkflowEvent(event: ProjectEvent): Promise<void> {
  if (event.type !== 'agent_run.finished') return startOnIssueEvent(event);
  for (const { id } of (await event.load()) as { id: number }[]) await advance(id);
}

// Takes the due workflows and sets their next time in one transaction, so two api
// replicas never start the same one. One in a locked workspace stays due and starts once the
// workspace opens.
async function claimDue() {
  const open = await outsideLockedWorkspaces(workflow.projectId);
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ workflow })
      .from(workflow)
      .innerJoin(project, eq(project.id, workflow.projectId))
      .where(
        and(
          eq(workflow.trigger, 'cron'),
          eq(workflow.status, 'active'),
          lte(workflow.nextRunAt, new Date()),
          isNull(project.archivedAt),
          open,
        ),
      )
      .limit(20)
      .for('update', { of: workflow, skipLocked: true });
    for (const { workflow: flow } of due) {
      await tx
        .update(workflow)
        .set({ nextRunAt: nextCronRun(flow.cron!) })
        .where(eq(workflow.id, flow.id));
    }
    return due.map((row) => row.workflow);
  });
}

export async function tickWorkflows(): Promise<void> {
  await reconcile();
  for (const flow of await claimDue()) {
    await startRun(flow, { trigger: 'cron' }).catch((error) =>
      console.error('[workflows] cron start failed:', error),
    );
  }
}
