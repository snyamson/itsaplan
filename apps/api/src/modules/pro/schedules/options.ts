import { and, eq, inArray } from 'drizzle-orm';
import { db, issueType, label } from '@repo/db';
import { HttpError } from '#shared/lib';
import type { ScheduleOptions, ScheduleOptionsInput } from '#modules/agents/schedules/extension';

export const EVENT_TYPES = [
  'issue.created',
  'issue.assigned',
  'issue.label_added',
  'comment.created',
];

// How many runs an event schedule starts in 24 hours unless it says otherwise: agents that
// answer each other's changes would otherwise go on without end.
export const DEFAULT_PER_DAY = 20;
const MAX_PER_DAY = 500;
const PRIORITIES = ['urgent', 'high', 'medium', 'low'];

// An empty or absent list matches every issue.
export interface ScheduleFilter {
  typeIds?: number[];
  labelIds?: number[];
  priorities?: string[];
  // Source keys, 'none' for the issues made here, and the ids of the accounts that created them.
  sources?: string[];
  creatorIds?: string[];
  perDay?: number;
}

function idList(value: unknown, name: string): number[] {
  if (!Array.isArray(value) || value.length > 100 || !value.every(Number.isInteger)) {
    throw new HttpError(400, `${name} is a list of ids`);
  }
  return value as number[];
}

function textList(value: unknown, name: string): string[] {
  const ok = (one: unknown) => typeof one === 'string' && one.length > 0 && one.length <= 100;
  if (!Array.isArray(value) || value.length > 100 || !value.every(ok)) {
    throw new HttpError(400, `${name} is a list of keys`);
  }
  return [...new Set(value as string[])];
}

async function assertInProject(
  table: typeof issueType | typeof label,
  ids: number[],
  projectId: number,
  name: string,
): Promise<void> {
  if (ids.length === 0) return;
  const rows = await db
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.projectId, projectId), inArray(table.id, ids)));
  if (rows.length !== new Set(ids).size) {
    throw new HttpError(400, `Select ${name} of this project`);
  }
}

// A copy points at its own labels and types. One with no new row keeps its old id, which
// matches no issue of the copy rather than every one.
function copied(filter: ScheduleFilter, maps: NonNullable<ScheduleOptionsInput['copy']>) {
  const out = { ...filter };
  if (out.typeIds) out.typeIds = out.typeIds.map((id) => maps.type.get(id) ?? id);
  if (out.labelIds) out.labelIds = out.labelIds.map((id) => maps.label.get(id) ?? id);
  return out;
}

export async function checkFilter({
  type,
  options,
  projectId,
  copy,
}: ScheduleOptionsInput): Promise<ScheduleOptions> {
  if (copy) return copied(options, copy) as ScheduleOptions;
  const { typeIds, labelIds, priorities, sources, creatorIds, perDay, ...unknown } = options;
  if (Object.keys(unknown).length > 0) {
    throw new HttpError(400, `Unknown schedule option: ${Object.keys(unknown)[0]}`);
  }
  if (type === 'cron' && Object.keys(options).length > 0) {
    throw new HttpError(400, 'A cron schedule takes no filter');
  }
  const out: ScheduleFilter = {};
  if (typeIds !== undefined) {
    out.typeIds = idList(typeIds, 'typeIds');
    await assertInProject(issueType, out.typeIds, projectId, 'issue types');
  }
  if (labelIds !== undefined) {
    out.labelIds = idList(labelIds, 'labelIds');
    await assertInProject(label, out.labelIds, projectId, 'labels');
  }
  if (priorities !== undefined) {
    if (!Array.isArray(priorities) || !priorities.every((one) => PRIORITIES.includes(one))) {
      throw new HttpError(400, `priorities holds ${PRIORITIES.join(', ')}`);
    }
    out.priorities = priorities as string[];
  }
  if (sources !== undefined) {
    out.sources = textList(sources, 'sources');
  }
  if (creatorIds !== undefined) {
    out.creatorIds = textList(creatorIds, 'creatorIds');
  }
  if (perDay !== undefined) {
    if (!Number.isInteger(perDay) || Number(perDay) < 1 || Number(perDay) > MAX_PER_DAY) {
      throw new HttpError(400, `perDay is a number from 1 to ${MAX_PER_DAY}`);
    }
    out.perDay = Number(perDay);
  }
  return out as ScheduleOptions;
}
