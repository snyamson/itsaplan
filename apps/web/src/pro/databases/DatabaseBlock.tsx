'use client';

import { useContext } from 'react';
import { Table2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DatabaseContext } from './databaseContext';
import ProjectDatabaseBlock from './ProjectDatabaseBlock';
import SharedDatabaseBlock from './SharedDatabaseBlock';

export default function DatabaseBlock({
  databaseId,
  editable,
}: {
  databaseId: number | null;
  editable: boolean;
}) {
  const t = useTranslations('pro.databases');
  const { projectKey, documentId, shareToken } = useContext(DatabaseContext);

  if (databaseId && documentId) {
    if (shareToken) {
      return (
        <SharedDatabaseBlock token={shareToken} documentId={documentId} databaseId={databaseId} />
      );
    }
    if (projectKey) {
      return (
        <ProjectDatabaseBlock
          projectKey={projectKey}
          documentId={documentId}
          databaseId={databaseId}
          editable={editable}
        />
      );
    }
  }
  // A page's history shows where a database was, not its rows.
  return (
    <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
      <Table2 className="size-4" />
      {t('database')}
    </p>
  );
}
