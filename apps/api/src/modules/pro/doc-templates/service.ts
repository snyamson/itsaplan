import { and, asc, eq } from 'drizzle-orm';
import { db, project, team } from '@repo/db';
import { documentTemplate } from '@repo/db/schema/pro';
import { readableProjectIds } from '#shared/access';
import { HttpError, iso } from '#shared/lib';
import type { PermissionAction, PermissionResource } from '#shared/permissions';
import { getWorkspaceRole, seesWorkspace } from '#modules/workspaces/service';

export const TEMPLATE_PERMISSION = 'document_templates';
const MAX_CONTENT_CHARS = 2_000_000;
const MAX_TEMPLATES = 200;

type Row = typeof documentTemplate.$inferSelect;

const view = (row: Row) => ({
  id: row.id,
  kind: row.kind as 'page' | 'block',
  name: row.name,
  createdAt: iso(row.createdAt),
});

// Whoever is in the workspace reads its templates; the owner and the admins change them, and so
// does whoever a team role grants the permission in a project of it.
async function mayChange(workspaceId: number, userId: string, action: PermissionAction) {
  const role = await getWorkspaceRole(workspaceId, userId);
  if (role === 'owner' || role === 'admin') return true;
  const inWorkspace = (
    await db
      .select({ id: project.id })
      .from(project)
      .innerJoin(team, eq(team.id, project.teamId))
      .where(eq(team.workspaceId, workspaceId))
  ).map((one) => one.id);
  if (inWorkspace.length === 0) return false;
  const held = await readableProjectIds(
    userId,
    [[TEMPLATE_PERMISSION as PermissionResource, action]],
    { projectIds: inWorkspace },
  );
  return held.length > 0;
}

async function assertSees(workspaceId: number, userId: string) {
  if (!(await seesWorkspace(workspaceId, userId))) throw new HttpError(404, 'Workspace not found');
}

async function assertMayChange(workspaceId: number, userId: string, action: PermissionAction) {
  await assertSees(workspaceId, userId);
  if (!(await mayChange(workspaceId, userId, action))) {
    throw new HttpError(403, 'You may not change the templates of this workspace');
  }
}

export async function listTemplates(workspaceId: number, userId: string, kind?: string) {
  await assertSees(workspaceId, userId);
  const rows = await db
    .select()
    .from(documentTemplate)
    .where(
      and(
        eq(documentTemplate.workspaceId, workspaceId),
        kind ? eq(documentTemplate.kind, kind) : undefined,
      ),
    )
    .orderBy(asc(documentTemplate.name), asc(documentTemplate.id));
  return {
    items: rows.map(view),
    canChange: await mayChange(workspaceId, userId, 'create'),
  };
}

async function find(id: number): Promise<Row> {
  const [row] = await db.select().from(documentTemplate).where(eq(documentTemplate.id, id));
  if (!row) throw new HttpError(404, 'Template not found');
  return row;
}

export async function getTemplate(id: number, userId: string) {
  const row = await find(id);
  await assertSees(row.workspaceId, userId);
  return { ...view(row), content: row.content as Record<string, unknown> };
}

export async function createTemplate(
  workspaceId: number,
  userId: string,
  input: { kind: 'page' | 'block'; name: string; content: Record<string, unknown> },
) {
  await assertMayChange(workspaceId, userId, 'create');
  const name = input.name.trim();
  if (!name) throw new HttpError(400, 'Name is required');
  if (input.content.type !== 'doc' || JSON.stringify(input.content).length > MAX_CONTENT_CHARS) {
    throw new HttpError(400, 'The content is not a page, or it is too large');
  }
  const held = await db
    .select({ id: documentTemplate.id })
    .from(documentTemplate)
    .where(eq(documentTemplate.workspaceId, workspaceId));
  if (held.length >= MAX_TEMPLATES) {
    throw new HttpError(400, `A workspace holds at most ${MAX_TEMPLATES} templates`);
  }
  const [row] = await db
    .insert(documentTemplate)
    .values({
      workspaceId,
      kind: input.kind,
      name,
      content: input.content,
      createdByUserId: userId,
    })
    .returning();
  return view(row!);
}

export async function renameTemplate(id: number, userId: string, name: string) {
  const row = await find(id);
  await assertMayChange(row.workspaceId, userId, 'edit');
  const next = name.trim();
  if (!next) throw new HttpError(400, 'Name is required');
  const [updated] = await db
    .update(documentTemplate)
    .set({ name: next, updatedAt: new Date() })
    .where(eq(documentTemplate.id, id))
    .returning();
  return view(updated!);
}

export async function deleteTemplate(id: number, userId: string) {
  const row = await find(id);
  await assertMayChange(row.workspaceId, userId, 'delete');
  await db.delete(documentTemplate).where(eq(documentTemplate.id, id));
}
