import { docDatabaseRow } from '@repo/db/schema/pro';
import { eq, sql } from 'drizzle-orm';
import { HttpError } from '#shared/lib';
import type { lockDatabase } from './fields';

// A database is read and sent whole, so its cells are bounded, as a page's content is.
export const MAX_ROW_BYTES = 100_000;
export const MAX_DATABASE_BYTES = 10_000_000;

type Tx = Parameters<typeof lockDatabase>[0];

export const cellBytes = (values: unknown) => Buffer.byteLength(JSON.stringify(values));

export function assertRowSize(bytes: number): void {
  if (bytes > MAX_ROW_BYTES) throw new HttpError(400, 'A row holds at most 100 KB');
}

export function assertDatabaseSize(bytes: number): void {
  if (bytes > MAX_DATABASE_BYTES) throw new HttpError(400, 'A database holds at most 10 MB');
}

export async function storedBytes(tx: Tx, databaseId: number): Promise<number> {
  const [found] = await tx
    .select({
      bytes: sql<string>`coalesce(sum(octet_length(${docDatabaseRow.values}::text)), 0)`,
    })
    .from(docDatabaseRow)
    .where(eq(docDatabaseRow.databaseId, databaseId));
  return Number(found!.bytes);
}
