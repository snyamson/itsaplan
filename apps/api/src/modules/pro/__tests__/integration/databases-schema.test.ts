import { beforeEach, describe, expect, it } from 'bun:test';
import { db, project, revision } from '@repo/db';
import { docDatabase, docDatabaseField, docDatabaseRow } from '@repo/db/schema/pro';
import { eq } from 'drizzle-orm';
import { authedApi, createProject } from '#tests/helpers/app';
import { signUpTestUser } from '#tests/helpers/auth';
import { resetDb } from '#tests/helpers/db';

async function setupProject(): Promise<number> {
  const owner = await signUpTestUser();
  await createProject(authedApi(owner.cookie), { key: 'MKT', name: 'Marketing' });
  const [row] = await db.select({ id: project.id }).from(project);
  return row!.id;
}

async function marker(projectId: number): Promise<number> {
  const [row] = await db
    .select({ rev: revision.rev })
    .from(revision)
    .where(eq(revision.scope, `databases:${projectId}`));
  return row?.rev ?? 0;
}

describe('database change marker', () => {
  beforeEach(resetDb);

  it('moves when a database, a column or a row is written', async () => {
    const projectId = await setupProject();
    let seen = await marker(projectId);
    const moved = async () => {
      const next = await marker(projectId);
      expect(next).not.toBe(seen);
      seen = next;
    };

    const [database] = await db
      .insert(docDatabase)
      .values({ projectId, name: 'Farms' })
      .returning();
    await moved();
    const databaseId = database!.id;
    await db
      .insert(docDatabaseField)
      .values({ databaseId, name: 'Name', type: 'text', position: 1 });
    await moved();
    const [row] = await db.insert(docDatabaseRow).values({ databaseId, position: 1 }).returning();
    await moved();
    await db.update(docDatabaseRow).set({ position: 2 }).where(eq(docDatabaseRow.id, row!.id));
    await moved();
    await db.update(docDatabase).set({ name: 'Plots' }).where(eq(docDatabase.id, databaseId));
    await moved();
    await db.delete(docDatabase).where(eq(docDatabase.id, databaseId));
    await moved();
  });
});
