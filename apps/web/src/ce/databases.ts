import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export const databasesEnabled: boolean = false;

export function useInlineDatabases(_projectKey: string) {
  return async (content: string, _format: 'markdown' | 'html') => content;
}

export function tableToDatabase(
  _table: ProseMirrorNode,
): { fields: { name: string }[]; rows: string[][] } | null {
  return null;
}

export async function createDatabaseFromTable(
  _projectKey: string,
  _documentId: number,
  _name: string,
  _input: { fields: { name: string }[]; rows: string[][] },
): Promise<number> {
  throw new Error('Databases are not available');
}

export type ViewType = 'table' | 'list' | 'cards' | 'kanban' | 'calendar' | 'chart';

export function useCreateDatabaseView(_projectKey: string) {
  return async (_databaseId: number, _type: ViewType): Promise<number> => {
    throw new Error('Databases are not available');
  };
}
