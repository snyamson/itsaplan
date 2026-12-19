import { eq } from 'drizzle-orm';
import { db, project, team } from '@repo/db';
import { readableProjectIds } from '#shared/access';
import type { PermissionAction, PermissionResource } from '#shared/permissions';

export interface ProjectScope {
  workspaceId?: number;
  projectIds?: number[];
}

// The projects the person holds the permission in, narrowed to a workspace and to the projects
// named. A scope that names none gives none, not every project.
export async function projectsInScope(
  userId: string,
  permission: [PermissionResource, PermissionAction],
  scope: ProjectScope,
): Promise<number[]> {
  let named = scope.projectIds;
  if (scope.workspaceId !== undefined) {
    const inWorkspace = (
      await db
        .select({ id: project.id })
        .from(project)
        .innerJoin(team, eq(team.id, project.teamId))
        .where(eq(team.workspaceId, scope.workspaceId))
    ).map((row) => row.id);
    named = named ? named.filter((id) => inWorkspace.includes(id)) : inWorkspace;
  }
  if (named?.length === 0) return [];
  return readableProjectIds(userId, [permission], { projectIds: named });
}
