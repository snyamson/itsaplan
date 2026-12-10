import { db } from '@repo/db';
import { sql } from 'drizzle-orm';
import { columnTimes } from '#modules/cycles/report-time';

const DAY_MS = 86_400_000;

type Row = Record<string, unknown>;
const rows = async <T extends Row>(query: ReturnType<typeof sql>) =>
  (await db.execute(query)) as unknown as T[];

// Time in each started column over the issues that were completed within the window and are
// still completed, and the minutes each person logged on the project's issues in it.
export async function getTimeReport(projectId: number, days: number) {
  const at = new Date();
  const start = new Date(at.getTime() - days * DAY_MS);

  const done = await rows<{ id: number }>(sql`
    SELECT DISTINCT s.issue_id AS id
      FROM issue_status s
      JOIN issue i ON i.id = s.issue_id
     WHERE i.project_id = ${projectId}
       AND s.state_type = 'completed' AND s.left_at IS NULL
       AND s.entered_at >= ${start.toISOString()}::timestamptz`);

  const times =
    done.length === 0
      ? { cycleTimeDays: null, columns: [] }
      : await columnTimes(projectId, { at, start, end: at, issueIds: done.map((r) => r.id) });

  const logged = await rows<{ userId: string; name: string; minutes: number }>(sql`
    SELECT w.user_id AS "userId", u.name, sum(w.minutes)::float8 AS minutes
      FROM issue_worklog w
      JOIN issue i ON i.id = w.issue_id
      JOIN "user" u ON u.id = w.user_id
     WHERE i.project_id = ${projectId}
       AND w.spent_on >= ${start.toISOString().slice(0, 10)}::date
     GROUP BY w.user_id, u.name
     ORDER BY minutes DESC, u.name`);

  return { days, completed: done.length, ...times, logged };
}
