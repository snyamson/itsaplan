'use client';

import { useEffect, useState } from 'react';
import { Ellipsis } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getDocument } from '@/lib/api/endpoints/documents';
import { qk } from '@/services/queryKeys';
import DatabaseDeleteDialog from './DatabaseDeleteDialog';
import DatabaseShareSwitch from './DatabaseShareSwitch';
import type { DatabaseChange } from './databases.service';
import type { Database } from './types';

export default function DatabaseHeader({
  projectKey,
  documentId,
  database,
  editable,
  onChange,
}: {
  projectKey: string;
  documentId: number;
  database: Database;
  editable: boolean;
  onChange: (change: DatabaseChange) => void;
}) {
  const t = useTranslations('pro.databases');
  const [name, setName] = useState(database.name);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => setName(database.name), [database.name]);
  const page = useQuery({
    queryKey: qk.document(projectKey, documentId),
    queryFn: () => getDocument(projectKey, documentId),
  });

  const rename = () => {
    if (!name.trim()) return setName(database.name);
    if (name !== database.name) onChange({ kind: 'rename', name });
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        {editable ? (
          <input
            value={name}
            maxLength={100}
            aria-label={t('name')}
            dir="auto"
            className="min-w-0 flex-1 rounded-md bg-transparent text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onChange={(event) => setName(event.target.value)}
            onBlur={rename}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }}
          />
        ) : (
          <p className="flex-1 text-sm font-medium" dir="auto">
            {database.name}
          </p>
        )}
        {editable && (
          <DatabaseShareSwitch
            projectKey={projectKey}
            documentId={documentId}
            databaseId={database.id}
          />
        )}
        {editable && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t('menu')}
              className="grid size-7 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Ellipsis className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {database.homeDocumentId !== documentId && (
                <DropdownMenuItem onSelect={() => onChange({ kind: 'home', documentId })}>
                  {t('makeHome')}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                {t('delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {page.data?.isPrivate && !database.isPrivate && (
        <p className="text-xs text-muted-foreground">{t('everyoneNote')}</p>
      )}
      {deleting && (
        <DatabaseDeleteDialog
          projectKey={projectKey}
          databaseId={database.id}
          onClose={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            onChange({ kind: 'remove' });
          }}
        />
      )}
    </div>
  );
}
