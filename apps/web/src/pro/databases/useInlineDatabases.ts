'use client';

import { useCallback } from 'react';
import { useShell } from '@/context/shellContext';
import { getDatabase } from './databases.service';
import { inlineDatabases } from './inlineDatabases';

// Writes a page's databases into its exported Markdown or HTML.
export function useInlineDatabases(projectKey: string) {
  const { project } = useShell();
  return useCallback(
    (content: string, format: 'markdown' | 'html') =>
      inlineDatabases({
        content,
        format,
        load: (id) => getDatabase(projectKey, id).catch(() => null),
        members: new Map(project?.assignees.map((person) => [person.userId, person.name])),
      }),
    [projectKey, project],
  );
}
