'use client';

import { useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useShell } from '@/context/shellContext';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { revScope } from '@/utils/revScopes';
import DatabaseHeader from './DatabaseHeader';
import DatabasePlaceholder from './DatabasePlaceholder';
import DatabaseTable from './DatabaseTable';
import { databaseKeys, useDatabase, useDatabaseChange } from './databases.service';

export default function ProjectDatabaseBlock({
  projectKey,
  documentId,
  databaseId,
  editable,
}: {
  projectKey: string;
  documentId: number;
  databaseId: number;
  editable: boolean;
}) {
  const { project } = useShell();
  const database = useDatabase(projectKey, databaseId);
  const change = useDatabaseChange(projectKey, databaseId);
  const members = useMemo(
    () => new Map(project?.assignees.map((person) => [person.userId, person.name])),
    [project],
  );
  useLiveRefresh({
    scope: project ? revScope.databases(project.project.id) : null,
    targets: [databaseKeys.one(projectKey, databaseId)],
  });

  if (database.isLoading) return <Skeleton className="h-24 w-full" />;
  if (!database.data) return <DatabasePlaceholder />;
  const canEdit = editable && database.data.canEdit;

  return (
    <div className="space-y-2">
      <DatabaseHeader
        projectKey={projectKey}
        documentId={documentId}
        database={database.data}
        editable={canEdit}
        onChange={change.mutate}
      />
      <DatabaseTable
        fields={database.data.fields}
        rows={database.data.rows}
        members={members}
        onChange={canEdit ? change.mutate : undefined}
      />
    </div>
  );
}
