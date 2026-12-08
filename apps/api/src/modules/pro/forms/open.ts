import { and, eq, isNull } from 'drizzle-orm';
import { db, project, team, workspace } from '@repo/db';
import { form, workspacePortal } from '@repo/db/schema/pro';
import { HttpError } from '#shared/lib';
import type { FormField } from './fields';

// A form anyone may fill in now: its workspace has public forms on.
export async function openForm(slug: string) {
  const [row] = await db
    .select({ form, portal: workspacePortal, workspaceName: workspace.name })
    .from(form)
    .innerJoin(project, eq(project.id, form.projectId))
    .innerJoin(team, eq(team.id, project.teamId))
    .innerJoin(workspace, eq(workspace.id, team.workspaceId))
    .innerJoin(workspacePortal, eq(workspacePortal.workspaceId, workspace.id))
    .where(
      and(
        eq(form.slug, slug),
        eq(form.active, true),
        eq(workspacePortal.enabled, true),
        isNull(project.archivedAt),
      ),
    );
  if (!row) throw new HttpError(404, 'Not found');
  return row;
}

// The address and name a public page is headed with.
export const headingOf = (row: Awaited<ReturnType<typeof openForm>>) => ({
  name: row.portal.name || row.workspaceName,
  address: row.portal.address ?? String(row.portal.workspaceId),
  logoLight: row.portal.logoLight != null,
  logoDark: row.portal.logoDark != null,
});

export async function publicForm(slug: string) {
  const row = await openForm(slug);
  return {
    name: row.form.name,
    intro: row.form.intro,
    fields: row.form.fields as FormField[],
    portal: headingOf(row),
  };
}
