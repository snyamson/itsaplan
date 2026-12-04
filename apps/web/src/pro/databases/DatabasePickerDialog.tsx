'use client';

import { useState } from 'react';
import { Table2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { createDatabase, useDatabaseList } from './databases.service';

// Creates a database on this page, or picks one the project already has.
export default function DatabasePickerDialog({
  projectKey,
  documentId,
  onPick,
  onClose,
}: {
  projectKey: string;
  documentId: number;
  onPick: (databaseId: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('pro.databases');
  const databases = useDatabaseList(projectKey);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  const create = async () => {
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
      onPick((await createDatabase(projectKey, { name, documentId })).id);
    } catch {
      setCreating(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle>{t('database')}</DialogTitle>
        </DialogHeader>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <Input
            value={name}
            maxLength={100}
            placeholder={t('name')}
            aria-label={t('name')}
            onChange={(event) => setName(event.target.value)}
          />
          <Button type="submit" disabled={!name.trim() || creating}>
            {t('create')}
          </Button>
        </form>
        {(databases.data?.length ?? 0) > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">{t('existing')}</p>
            <ul className="max-h-60 overflow-y-auto">
              {databases.data!.map((database) => (
                <li key={database.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    onClick={() => onPick(database.id)}
                  >
                    <Table2 className="size-4 text-muted-foreground" />
                    <span className="truncate" dir="auto">
                      {database.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
