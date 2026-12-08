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

export const scheduleType = (event: ProjectEvent) => SCHEDULE_TYPES[event.type];

export interface Happening {
  issueId: number;
  // What happened to the issue, as the end of a sentence about it.
  text: string;
  // The labels the event added, for a 'label added' one.
  labelIds?: number[];
}

export async function happenings(type: string, event: ProjectEvent): Promise<Happening[]> {
  const payloads = await event.load();
  if (type === 'comment.created') {
    return (
      (payloads as CommentPayload[])
        // Anyone may write on a synced repository issue, and each run is paid for.
        .filter((comment) => comment.actorUserId)
        .map((comment) => ({
          issueId: comment.issueId,
          text: `got a comment from ${comment.actorName ?? 'someone'}`,
        }))
    );
  }
  const rows = payloads as IssuePayload[];
  if (type === 'issue.created')
    return rows.map((row) => ({ issueId: row.id, text: 'was created' }));
  if (type === 'issue.assigned') {
    return rows
      .filter((row) => row.assignee)
      .map((row) => ({
        issueId: row.id,
        text: `was assigned to ${row.assignee!.name ?? 'someone'}`,
      }));
  }
  return rows.map((row) => {
    const added = row.labelChange?.added ?? [];
    return {
      issueId: row.id,
      text: `got the label ${added.map((one) => `"${one.name}"`).join(', ')}`,
      labelIds: added.map((one) => one.id),
    };
  });
}

// Whether a 'label added' start wants one of the labels: with none chosen, any of them.
export function wantsLabels(options: ScheduleFilter, added?: number[]): boolean {
  if (!added) return true;
  const { labelIds = [] } = options;
  return added.some((id) => labelIds.length === 0 || labelIds.includes(id));
}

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
  const type = scheduleType(event);
  if (!type) return;
  const schedules = await activeSchedules(event.projectId, type);
  if (schedules.length === 0) return;
  const actor = actorId(event.actor);

  for (const { issueId, text, labelIds } of await happenings(type, event)) {
    const wanted = schedules.filter((schedule) =>
      wantsLabels(schedule.options as ScheduleFilter, labelIds),
    );
    await queueScheduleRuns(
      wanted.map((schedule) => schedule.id),
      [issueId],
      actor,
      (row) => `Work item ${row.identifier}: "${row.title}" ${text}.`,
    );
  }
}
