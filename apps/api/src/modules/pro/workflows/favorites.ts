import { and, eq, inArray } from 'drizzle-orm';
import { db, favorite, project, team } from '@repo/db';
import { workflow } from '@repo/db/schema/pro';
import { readableProjectIds } from '#shared/access';
import type { FavoriteKindSource } from '#modules/favorites/extension';
import { projectRefSql } from '#modules/teams/ref';

export const WORKFLOW_FAVORITE = 'workflow';

// Workflows a person keeps among their favorites, found again by those who may still read them.
export const workflowFavorites: FavoriteKindSource = {
  kind: WORKFLOW_FAVORITE,
  async workspaceOf(id) {
    const [row] = await db
      .select({ workspaceId: team.workspaceId })
      .from(workflow)
      .innerJoin(project, eq(project.id, workflow.projectId))
      .innerJoin(team, eq(team.id, project.teamId))
      .where(eq(workflow.id, id));
    return row?.workspaceId ?? null;
  },
  async targets(ids, { workspaceId, userId }) {
    const rows = await db
      .select({
        id: workflow.id,
        title: workflow.name,
        projectId: workflow.projectId,
        projectRef: projectRefSql,
        workspaceId: team.workspaceId,
      })
      .from(workflow)
      .innerJoin(project, eq(project.id, workflow.projectId))
      .innerJoin(team, eq(team.id, project.teamId))
      .where(inArray(workflow.id, ids));
    const readable = new Set(
      await readableProjectIds(userId, [['agent_schedules', 'read']], {
        projectIds: [...new Set(rows.map((row) => row.projectId))],
      }),
    );
    const found = new Map(
      rows
        .filter((row) => row.workspaceId === workspaceId && readable.has(row.projectId))
        .map((row) => [row.id, { title: row.title, projectRef: row.projectRef }]),
    );
    const there = new Set(rows.map((row) => row.id));
    return { found, gone: ids.filter((id) => !there.has(id)) };
  },
};

export async function favoriteWorkflowIds(userId: string, ids: number[]): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ id: favorite.extensionId })
    .from(favorite)
    .where(
      and(
        eq(favorite.userId, userId),
        eq(favorite.extensionKind, WORKFLOW_FAVORITE),
        inArray(favorite.extensionId, ids),
      ),
    );
  return new Set(rows.map((row) => row.id!));
}
