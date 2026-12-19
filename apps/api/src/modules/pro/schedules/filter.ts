import { and, count, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { db, agentRun, issue, issueLabel } from '@repo/db';
import type { ScheduleForExtension } from '#modules/agents/schedules/extension';
import { issueSourceSql, NO_SOURCE } from '../issue-source';
import { DEFAULT_PER_DAY, EVENT_TYPES, type ScheduleFilter } from './options';

export async function matching(filter: ScheduleFilter, issueIds: number[]): Promise<number[]> {
  const { typeIds = [], labelIds = [], priorities = [], sources = [], creatorIds = [] } = filter;
  const named =
    typeIds.length + labelIds.length + priorities.length + sources.length + creatorIds.length;
  if (named === 0) return issueIds;
  const rows = await db
    .select({ id: issue.id })
    .from(issue)
    .where(
      and(
        inArray(issue.id, issueIds),
        typeIds.length ? inArray(issue.typeId, typeIds) : undefined,
        priorities.length ? inArray(issue.priority, priorities) : undefined,
        creatorIds.length ? inArray(issue.createdByUserId, creatorIds) : undefined,
        sources.length
          ? or(
              sources.includes(NO_SOURCE) ? sql`${issueSourceSql} IS NULL` : undefined,
              inArray(
                issueSourceSql,
                sources.filter((one) => one !== NO_SOURCE),
              ),
            )
          : undefined,
        labelIds.length
          ? inArray(
              issue.id,
              db
                .select({ id: issueLabel.issueId })
                .from(issueLabel)
                .where(inArray(issueLabel.labelId, labelIds)),
            )
          : undefined,
      ),
    );
  return rows.map((row) => row.id);
}

// The issues that start a run of the schedule: those its filter matches, up to what is left
// of its daily number.
export async function filterIssues(
  schedule: ScheduleForExtension,
  issueIds: number[],
): Promise<number[]> {
  const filter = schedule.options as ScheduleFilter;
  // The labels of a "label added" schedule name the label that has to be added, which only
  // the event knows (./events).
  const found = await matching(
    schedule.type === 'issue.label_added' ? { ...filter, labelIds: [] } : filter,
    issueIds,
  );
  const cap = filter.perDay ?? (EVENT_TYPES.includes(schedule.type) ? DEFAULT_PER_DAY : null);
  if (cap === null || found.length === 0) return found;
  const [{ runs }] = await db
    .select({ runs: count() })
    .from(agentRun)
    .where(
      and(
        eq(agentRun.scheduleId, schedule.id),
        gt(agentRun.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  return found.slice(0, Math.max(0, cap - runs));
}
