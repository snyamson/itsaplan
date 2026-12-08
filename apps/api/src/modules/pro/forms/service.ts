import { randomBytes } from 'node:crypto';
import { and, asc, count, eq } from 'drizzle-orm';
import { db, teamWorkspaceId } from '@repo/db';
import { form, workspacePortal } from '@repo/db/schema/pro';
import { HttpError, iso } from '#shared/lib';
import { assertFields, type FormField } from './fields';

const MAX_FORMS = 20;

export interface FormInput {
  name: string;
  intro: string;
  fields: FormField[];
  active: boolean;
}

type Row = typeof form.$inferSelect;

const view = (row: Row) => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  intro: row.intro,
  fields: row.fields as FormField[],
  active: row.active,
  createdAt: iso(row.createdAt),
});

function checked(input: FormInput) {
  const name = input.name.trim();
  if (!name) throw new HttpError(400, 'A form needs a name');
  assertFields(input.fields);
  return { name, intro: input.intro.trim(), fields: input.fields, active: input.active };
}

// With whether the workspace lets forms open at all.
export async function listForms(project: { id: number; teamId: number }) {
  const rows = await db
    .select()
    .from(form)
    .where(eq(form.projectId, project.id))
    .orderBy(asc(form.id));
  const workspaceId = await teamWorkspaceId(project.teamId, db);
  const [portal] = await db
    .select({ enabled: workspacePortal.enabled })
    .from(workspacePortal)
    .where(eq(workspacePortal.workspaceId, workspaceId));
  return { open: portal?.enabled ?? false, forms: rows.map(view) };
}

export async function createForm(projectId: number, input: FormInput) {
  const values = checked(input);
  const [{ forms }] = await db
    .select({ forms: count() })
    .from(form)
    .where(eq(form.projectId, projectId));
  if (forms >= MAX_FORMS) throw new HttpError(400, `A project has up to ${MAX_FORMS} forms`);
  const [row] = await db
    .insert(form)
    .values({ ...values, projectId, slug: randomBytes(9).toString('base64url') })
    .returning();
  return view(row!);
}

export async function updateForm(projectId: number, id: number, input: FormInput) {
  const [row] = await db
    .update(form)
    .set(checked(input))
    .where(and(eq(form.id, id), eq(form.projectId, projectId)))
    .returning();
  if (!row) throw new HttpError(404, 'Form not found');
  return view(row);
}

export async function deleteForm(projectId: number, id: number): Promise<void> {
  const [row] = await db
    .delete(form)
    .where(and(eq(form.id, id), eq(form.projectId, projectId)))
    .returning({ id: form.id });
  if (!row) throw new HttpError(404, 'Form not found');
}
