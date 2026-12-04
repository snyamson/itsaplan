import { createDatabase } from './databases.service';
import type { TableInput } from './tableToDatabase';

export const databasesEnabled: boolean = true;

export async function createDatabaseFromTable(
  projectKey: string,
  documentId: number,
  name: string,
  input: TableInput,
): Promise<number> {
  return (await createDatabase(projectKey, { name, documentId, ...input })).id;
}
