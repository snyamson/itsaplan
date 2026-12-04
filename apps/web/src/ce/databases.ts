import { createContext } from 'react';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';

export const databasesEnabled: boolean = false;

export const DatabaseContext = createContext<{
  projectKey: string | null;
  documentId: number | null;
  shareToken: string | null;
}>({ projectKey: null, documentId: null, shareToken: null });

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
