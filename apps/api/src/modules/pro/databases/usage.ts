import { db, projectDocument } from '@repo/db';
import { and, count, eq, isNull, or, sql, type SQL } from 'drizzle-orm';

// The pages whose content holds the block: in the editor's JSON, or in the Markdown of a page
// no editor has opened yet.
function shows(databaseId: number): SQL {
  const attr = `data-database-id="${databaseId}"`;
  return or(
    sql`jsonb_path_exists(${projectDocument.contentJson},
      '$.** ? (@.type == "database" && @.attrs.databaseId == $id)',
      jsonb_build_object('id', ${databaseId}::int))`,
    and(
      isNull(projectDocument.contentJson),
      sql`position(${attr} in ${projectDocument.content}) > 0`,
    ),
  )!;
}

export async function documentShowsDatabase(
  documentId: number,
  databaseId: number,
): Promise<boolean> {
  const [row] = await db
    .select({ id: projectDocument.id })
    .from(projectDocument)
    .where(and(eq(projectDocument.id, documentId), shows(databaseId)));
  return row !== undefined;
}

export async function databasePageCount(projectId: number, databaseId: number): Promise<number> {
  const [row] = await db
    .select({ pages: count() })
    .from(projectDocument)
    .where(and(eq(projectDocument.projectId, projectId), shows(databaseId)));
  return row!.pages;
}
