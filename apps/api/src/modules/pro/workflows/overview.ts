import { count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, project, team, user } from '@repo/db';
import { workflow, workflowRun } from '@repo/db/schema/pro';
import { iso } from '#shared/lib';
import { projectRefSql } from '#modules/teams/ref';
import { projectsInScope, type ProjectScope } from '../scope';
import { favoriteWorkflowIds } from './favorites';
import type { WorkflowStep } from './steps';

type Window = { limit: number; offset: number };

// The workflows of every project the person may read them in, each with its project and how its
// latest run ended.
export async function listWorkflowsAcross(userId: string, scope: ProjectScope, window: Window) {
  const ids = await projectsInScope(userId, ['agent_schedules', 'read'], scope);
  if (ids.length === 0) return { items: [], total: 0 };
  const where = inArray(workflow.projectId, ids);
  const rows = await db
    .select({
      id: workflow.id,
      name: workflow.name,
      status: workflow.status,
      trigger: workflow.trigger,
      steps: workflow.steps,
      nextRunAt: workflow.nextRunAt,
      projectId: workflow.projectId,
      projectKey: projectRefSql,
      projectName: project.name,
      lastRunStatus: sql<
        string | null
      >`(select r.status from workflow_run r where r.workflow_id = ${workflow.id} order by r.id desc limit 1)`,
      lastRunAt: sql<
        string | null
      >`(select r.created_at from workflow_run r where r.workflow_id = ${workflow.id} order by r.id desc limit 1)`,
    })
    .from(workflow)
    .innerJoin(project, eq(project.id, workflow.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .where(where)
    .orderBy(project.name, workflow.id)
    .limit(window.limit)
    .offset(window.offset);
  const [{ total }] = await db.select({ total: count() }).from(workflow).where(where);
  const starred = await favoriteWorkflowIds(
    userId,
    rows.map((row) => row.id),
  );
  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      status: row.status,
      trigger: row.trigger,
      steps: (row.steps as WorkflowStep[]).length,
      nextRunAt: row.nextRunAt ? iso(row.nextRunAt) : null,
      projectId: row.projectId,
      projectKey: row.projectKey,
      projectName: row.projectName,
      lastRunStatus: row.lastRunStatus,
      lastRunAt: row.lastRunAt ? iso(new Date(row.lastRunAt)) : null,
      isFavorite: starred.has(row.id),
    })),
    total,
  };
}

// The newest runs of those workflows, or of one of them.
export async function listRunsAcross(
  userId: string,
  scope: ProjectScope,
  window: Window,
  workflowId?: number,
) {
  const ids = await projectsInScope(userId, ['agent_schedules', 'read'], scope);
  if (ids.length === 0) return { items: [], total: 0 };
  const where = workflowId
    ? sql`${inArray(workflow.projectId, ids)} and ${workflow.id} = ${workflowId}`
    : inArray(workflow.projectId, ids);
  const rows = await db
    .select({
      id: workflowRun.id,
      status: workflowRun.status,
      trigger: workflowRun.trigger,
      error: workflowRun.error,
      createdAt: workflowRun.createdAt,
      finishedAt: workflowRun.finishedAt,
      startedByName: user.name,
      workflowId: workflow.id,
      workflowName: workflow.name,
      projectKey: projectRefSql,
      projectName: project.name,
    })
    .from(workflowRun)
    .innerJoin(workflow, eq(workflow.id, workflowRun.workflowId))
    .innerJoin(project, eq(project.id, workflow.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .leftJoin(user, eq(user.id, workflowRun.startedByUserId))
    .where(where)
    .orderBy(desc(workflowRun.id))
    .limit(window.limit)
    .offset(window.offset);
  const [{ total }] = await db
    .select({ total: count() })
    .from(workflowRun)
    .innerJoin(workflow, eq(workflow.id, workflowRun.workflowId))
    .where(where);
  return {
    items: rows.map((row) => ({
      ...row,
      createdAt: iso(row.createdAt),
      finishedAt: row.finishedAt ? iso(row.finishedAt) : null,
    })),
    total,
  };
}
