'use client';

import { Skeleton } from '@/components/ui/skeleton';
import DatabasePlaceholder from './DatabasePlaceholder';
import DatabaseViews from './DatabaseViews';
import { useSharedDatabase } from './databases.service';

export default function SharedDatabaseBlock({
  token,
  documentId,
  databaseId,
  viewId,
}: {
  token: string;
  documentId: number;
  databaseId: number;
  viewId: number | null;
}) {
  const database = useSharedDatabase(token, documentId, databaseId);
  if (database.isLoading) return <Skeleton className="h-24 w-full" />;
  if (!database.data) return <DatabasePlaceholder />;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium" dir="auto">
        {database.data.name}
      </p>
      {database.data.fields.length > 0 && (
        <DatabaseViews
          fields={database.data.fields}
          rows={database.data.rows}
          view={database.data.views?.find((view) => view.id === viewId)}
          members={null}
        />
      )}
    </div>
  );
}
