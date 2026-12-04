'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useShell } from '@/context/shellContext';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { revScope } from '@/utils/revScopes';
import DatabaseHeader from './DatabaseHeader';
import DatabasePlaceholder from './DatabasePlaceholder';
import DatabaseViews from './DatabaseViews';
import DatabaseViewTabs from './DatabaseViewTabs';
import DatabaseViewToolbar from './DatabaseViewToolbar';
import { createDatabaseView } from './createDatabaseView';
import { databaseKeys, useDatabase, useDatabaseChange } from './databases.service';
import type { ViewType } from './types';
import { useViewNames } from './useViewNames';

export default function ProjectDatabaseBlock({
  projectKey,
  documentId,
  databaseId,
  viewId,
  editable,
  onViewChange,
}: {
  projectKey: string;
  documentId: number;
  databaseId: number;
  viewId: number | null;
  editable: boolean;
  onViewChange: (viewId: number | null) => void;
}) {
  const { project } = useShell();
  const t = useTranslations('pro.databases');
  const database = useDatabase(projectKey, databaseId);
  const change = useDatabaseChange(projectKey, databaseId);
  const viewNames = useViewNames();
  const client = useQueryClient();
  // A reader may look at another view without changing which one the page keeps.
  const [looking, setLooking] = useState<number | null | undefined>(undefined);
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
  const activeId = looking === undefined ? viewId : looking;
  const view = database.data.views.find((found) => found.id === activeId);
  const select = (id: number | null) => {
    if (canEdit) {
      setLooking(undefined);
      onViewChange(id);
    } else setLooking(id);
  };
  const addView = async (type: ViewType) => {
    try {
      const id = await createDatabaseView(projectKey, databaseId, type, viewNames(type));
      await client.invalidateQueries({ queryKey: databaseKeys.one(projectKey, databaseId) });
      select(id);
    } catch {
      // The api client reports the refusal.
    }
  };

  return (
    <div className="space-y-2">
      <DatabaseHeader
        projectKey={projectKey}
        documentId={documentId}
        database={database.data}
        editable={canEdit}
        onChange={change.mutate}
      />
      <div className="flex flex-wrap items-center justify-between gap-1">
        <DatabaseViewTabs
          views={database.data.views}
          activeId={view?.id ?? null}
          onSelect={select}
          onAdd={canEdit ? (type) => void addView(type) : undefined}
        />
        {canEdit && view && (
          <DatabaseViewToolbar
            fields={database.data.fields}
            view={view}
            onChange={change.mutate}
            onDeleted={() => select(null)}
          />
        )}
      </div>
      <DatabaseViews
        fields={database.data.fields}
        rows={database.data.rows}
        view={view}
        members={members}
        onChange={canEdit ? change.mutate : undefined}
      />
      {canEdit && view && view.type !== 'table' && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => change.mutate({ kind: 'addRow' })}
        >
          <Plus />
          {t('addRow')}
        </Button>
      )}
    </div>
  );
}
