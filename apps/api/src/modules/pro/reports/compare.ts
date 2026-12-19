import { and, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { db, issue, project, projectColumn, team } from '@repo/db';
import { readableProjectIds } from '#shared/access';
import { repositorySource } from '#modules/issues/sources';
import { teamRef } from '#modules/teams/ref';
import { REQUEST_SOURCE } from '../forms/requests';

const OPEN = sql`${projectColumn.stateType} NOT IN ('completed', 'canceled')`;

// A repository host, else the form an accepted request came through; null for an issue made here.
const sourceOf = sql<string | null>`coalesce(${repositorySource}, (
  SELECT ${REQUEST_SOURCE}::text FROM form_request fr
   WHERE fr.issue_id = ${issue}.id AND fr.status = 'accepted' LIMIT 1))`;

export const NO_SOURCE = 'none';

// What the projects of a workspace the person may read dashboards of hold, side by side, and
// how many of their issues came from each source. `source` narrows the projects' figures to
// the issues of one source ('none' for those made here); the sources always count them all.
export async function compareProjects(
  userId: string,
  workspaceId: number,
  opts: { days: number; source?: string },
) {
  const inWorkspace = (
    await db
      .select({ id: project.id })
      .from(project)
      .innerJoin(team, eq(team.id, project.teamId))
      .where(eq(team.workspaceId, workspaceId))
  ).map((row) => row.id);
  const ids = inWorkspace.length
    ? await readableProjectIds(userId, [['dashboards', 'read']], { projectIds: inWorkspace })
    : [];
  if (ids.length === 0) return { days: opts.days, projects: [], sources: [] };

  const since = sql`now() - make_interval(days => ${opts.days})`;
  const bySource: SQL | undefined = !opts.source
    ? undefined
    : opts.source === NO_SOURCE
      ? sql`${sourceOf} IS NULL`
      : sql`${sourceOf} = ${opts.source}`;
  const [projects, sources] = await Promise.all([
    db
      .select({
        projectId: project.id,
        key: project.key,
        name: project.name,
        teamId: team.id,
        teamSlug: team.slug,
        team: team.name,
        open: sql<number>`(count(${issue.id}) FILTER (WHERE ${OPEN}))::int`,
        inProgress: sql<number>`(count(${issue.id}) FILTER (WHERE ${projectColumn.stateType} = 'started'))::int`,
        overdue: sql<number>`(count(${issue.id}) FILTER (WHERE ${OPEN} AND ${issue.dueDate} < CURRENT_DATE))::int`,
        created: sql<number>`(count(${issue.id}) FILTER (WHERE ${issue.createdAt} >= ${since}))::int`,
        closed: sql<number>`(count(${issue.id}) FILTER (WHERE EXISTS (
          SELECT 1 FROM issue_status cur
           WHERE cur.issue_id = ${issue}.id AND cur.left_at IS NULL
             AND cur.state_type = 'completed' AND cur.entered_at >= ${since})))::int`,
      })
      .from(project)
      .innerJoin(team, eq(team.id, project.teamId))
      .leftJoin(issue, and(eq(issue.projectId, project.id), isNull(issue.archivedAt), bySource))
      .leftJoin(projectColumn, eq(projectColumn.id, issue.columnId))
      .where(inArray(project.id, ids))
      .groupBy(project.id, team.id)
      .orderBy(team.name, project.name),
    db
      .select({ source: sourceOf, issues: sql<number>`count(*)::int` })
      .from(issue)
      .where(and(inArray(issue.projectId, ids), isNull(issue.archivedAt)))
      .groupBy(sql`1`)
      .orderBy(sql`count(*) DESC`),
  ]);
  return {
    days: opts.days,
    projects: projects.map(({ teamSlug, ...row }) => ({
      ...row,
      ref: `${teamRef({ id: row.teamId, slug: teamSlug })}.${row.key}`,
    })),
    sources,
  };
}
