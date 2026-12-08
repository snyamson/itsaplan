import { and, eq } from 'drizzle-orm';
import { db, agentSchedule } from '@repo/db';
import { actorId } from '#modules/issues/activity';
import { queueScheduleRuns } from '#modules/agents/schedules/issue-runs';
import type { ProjectEvent } from '#modules/webhooks/emit';
import type { ScheduleFilter } from './options';

interface IssuePayload {
  id: number;
  assignee: { name: string | null } | null;
  labelChange?: { added: { id: number; name: string | null }[] };
}

interface CommentPayload {
  issueId: number;
  actorUserId: string | null;
  actorName: string | null;
}

// The schedule type an event of the project starts.
const SCHEDULE_TYPES: Partial<Record<string, string>> = {
  'issue.created': 'issue.created',
  'issue.assigned': 'issue.assigned',
  'issue.label_changed': 'issue.label_added',
  'comment.created': 'comment.created',
};

function activeSchedules(projectId: number, type: string) {
  return db
    .select({ id: agentSchedule.id, options: agentSchedule.options })
    .from(agentSchedule)
    .where(
      and(
        eq(agentSchedule.projectId, projectId),
        eq(agentSchedule.type, type),
        eq(agentSchedule.status, 'active'),
      ),
    );
}

export async function startEventSchedules(event: ProjectEvent): Promise<void> {
  const type = SCHEDULE_TYPES[event.type];
  if (!type) return;
  const schedules = await activeSchedules(event.projectId, type);
  if (schedules.length === 0) return;
  const actor = actorId(event.actor);
  const all = schedules.map((schedule) => schedule.id);
  const queue = (ids: number[], issueId: number, happened: string) =>
    queueScheduleRuns(
      ids,
      [issueId],
      actor,
      (row) => `Work item ${row.identifier}: "${row.title}" ${happened}.`,
    );

  for (const payload of await event.load()) {
    if (type === 'comment.created') {
      const comment = payload as CommentPayload;
      // Anyone may write on a synced repository issue, and each run is paid for.
      if (!comment.actorUserId) continue;
      await queue(all, comment.issueId, `got a comment from ${comment.actorName ?? 'someone'}`);
      continue;
    }
    const row = payload as IssuePayload;
    if (type === 'issue.created') {
      await queue(all, row.id, 'was created');
    } else if (type === 'issue.assigned') {
      if (row.assignee)
        await queue(all, row.id, `was assigned to ${row.assignee.name ?? 'someone'}`);
    } else {
      const added = row.labelChange?.added ?? [];
      const wanted = schedules.filter((schedule) => {
        const { labelIds = [] } = schedule.options as ScheduleFilter;
        return added.some((one) => labelIds.length === 0 || labelIds.includes(one.id));
      });
      const names = added.map((one) => `"${one.name}"`).join(', ');
      await queue(
        wanted.map((schedule) => schedule.id),
        row.id,
        `got the label ${names}`,
      );
    }
  }
}
