'use client';

import { createDatabaseView } from './createDatabaseView';
import type { ViewType } from './types';
import { useViewNames } from './useViewNames';

export function useCreateDatabaseView(projectKey: string) {
  const names = useViewNames();
  return (databaseId: number, type: ViewType) =>
    createDatabaseView(projectKey, databaseId, type, names(type));
}
