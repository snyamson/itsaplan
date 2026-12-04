'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import type { TableInput } from './tableToDatabase';
import type {
  Database,
  DatabaseSummary,
  FieldType,
  Option,
  Row,
  SharedDatabase,
  Value,
  View,
  ViewConfig,
  ViewType,
} from './types';

const base = (projectKey: string) => `/projects/${encodeURIComponent(projectKey)}`;
const databasePath = (projectKey: string, id: number) => `${base(projectKey)}/databases/${id}`;
const send = <T>(path: string, method: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

export const databaseKeys = {
  list: (projectKey: string) => ['pro', 'databases', projectKey] as const,
  one: (projectKey: string, id: number) => ['pro', 'database', projectKey, id] as const,
  shares: (projectKey: string, documentId: number) =>
    ['pro', 'database-shares', projectKey, documentId] as const,
};

export const getDatabase = (projectKey: string, id: number) =>
  request<Database>(databasePath(projectKey, id));

export const createDatabase = (
  projectKey: string,
  input: { name: string; documentId: number } & Partial<TableInput>,
) => send<Database>(`${base(projectKey)}/databases`, 'POST', input);

export const databaseUsage = (projectKey: string, id: number) =>
  request<{ pages: number }>(`${databasePath(projectKey, id)}/usage`);

export function useDatabase(projectKey: string, id: number) {
  return useQuery({
    queryKey: databaseKeys.one(projectKey, id),
    queryFn: () => getDatabase(projectKey, id),
    retry: false,
  });
}

export const addDatabaseView = (
  projectKey: string,
  id: number,
  input: { name: string; type: ViewType; config?: ViewConfig },
) => send<View>(`${databasePath(projectKey, id)}/views`, 'POST', input);

export const addDatabaseField = (
  projectKey: string,
  id: number,
  input: { name: string; type: FieldType; options?: { name: string }[] },
) => send<Database>(`${databasePath(projectKey, id)}/fields`, 'POST', input);

export function useDatabaseList(projectKey: string) {
  return useQuery({
    queryKey: databaseKeys.list(projectKey),
    queryFn: () => request<DatabaseSummary[]>(`${base(projectKey)}/databases`),
  });
}

export function useSharedDatabase(token: string, documentId: number, id: number) {
  return useQuery({
    queryKey: ['pro', 'shared-database', token, documentId, id],
    queryFn: () =>
      request<SharedDatabase>(`/share/document/${token}/databases/${id}?documentId=${documentId}`),
    retry: false,
  });
}

export type DatabaseChange =
  | { kind: 'rename'; name: string }
  | { kind: 'home'; documentId: number }
  | { kind: 'remove' }
  | { kind: 'addField'; name: string; type: FieldType }
  | { kind: 'field'; fieldId: number; name?: string; options?: Partial<Option>[] }
  | { kind: 'removeField'; fieldId: number }
  | { kind: 'addRow' }
  | { kind: 'cell'; rowId: number; fieldId: number; value: Value | null }
  | { kind: 'removeRow'; rowId: number }
  | { kind: 'view'; viewId: number; name?: string; config?: ViewConfig }
  | { kind: 'removeView'; viewId: number };

function apply(path: string, change: DatabaseChange): Promise<unknown> {
  switch (change.kind) {
    case 'rename':
      return send(path, 'PATCH', { name: change.name });
    case 'home':
      return send(path, 'PATCH', { homeDocumentId: change.documentId });
    case 'remove':
      return send(path, 'DELETE');
    case 'addField':
      return send(`${path}/fields`, 'POST', { name: change.name, type: change.type });
    case 'field':
      return send(`${path}/fields/${change.fieldId}`, 'PATCH', {
        name: change.name,
        options: change.options,
      });
    case 'removeField':
      return send(`${path}/fields/${change.fieldId}`, 'DELETE');
    case 'addRow':
      return send<Row>(`${path}/rows`, 'POST', {});
    case 'cell':
      return send(`${path}/rows/${change.rowId}`, 'PATCH', {
        values: { [change.fieldId]: change.value },
      });
    case 'removeRow':
      return send(`${path}/rows/${change.rowId}`, 'DELETE');
    case 'view':
      return send(`${path}/views/${change.viewId}`, 'PATCH', {
        name: change.name,
        config: change.config,
      });
    case 'removeView':
      return send(`${path}/views/${change.viewId}`, 'DELETE');
  }
}

// Every write to one database. A cell shows its new value at once and goes back if refused.
export function useDatabaseChange(projectKey: string, id: number) {
  const client = useQueryClient();
  const key = databaseKeys.one(projectKey, id);
  return useMutation({
    mutationFn: (change: DatabaseChange) => apply(databasePath(projectKey, id), change),
    onMutate: async (change) => {
      if (change.kind !== 'cell') return {};
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<Database>(key);
      if (before) {
        client.setQueryData<Database>(key, {
          ...before,
          rows: before.rows.map((row) => {
            if (row.id !== change.rowId) return row;
            const values = { ...row.values };
            if (change.value === null) delete values[String(change.fieldId)];
            else values[String(change.fieldId)] = change.value;
            return { ...row, values };
          }),
        });
      }
      return { before };
    },
    onError: (_error, _change, context) => {
      if (context && 'before' in context && context.before)
        client.setQueryData(key, context.before);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: databaseKeys.list(projectKey) });
    },
  });
}

const sharesPath = (projectKey: string, documentId: number) =>
  `${base(projectKey)}/documents/${documentId}/database-shares`;

export function useDatabaseShares(projectKey: string, documentId: number, enabled: boolean) {
  return useQuery({
    queryKey: databaseKeys.shares(projectKey, documentId),
    queryFn: () =>
      request<{ linked: boolean; databaseIds: number[] }>(sharesPath(projectKey, documentId)),
    enabled,
    retry: false,
    refetchOnMount: 'always',
  });
}

export function useSetDatabaseShare(projectKey: string, documentId: number, id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (shared: boolean) =>
      send(`${sharesPath(projectKey, documentId)}/${id}`, 'PUT', { shared }),
    onSettled: () =>
      client.invalidateQueries({ queryKey: databaseKeys.shares(projectKey, documentId) }),
  });
}
