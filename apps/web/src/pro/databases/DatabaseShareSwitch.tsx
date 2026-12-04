'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Switch } from '@/components/ui/switch';
import DatabaseShareConfirm from './DatabaseShareConfirm';
import { useDatabaseShares, useSetDatabaseShare } from './databases.service';

// Shows only while a public link reaches the page.
export default function DatabaseShareSwitch({
  projectKey,
  documentId,
  databaseId,
}: {
  projectKey: string;
  documentId: number;
  databaseId: number;
}) {
  const t = useTranslations('pro.databases');
  const shares = useDatabaseShares(projectKey, documentId, true);
  const setShare = useSetDatabaseShare(projectKey, documentId, databaseId);
  const [asking, setAsking] = useState(false);
  if (!shares.data?.linked) return null;
  const on = shares.data.databaseIds.includes(databaseId);

  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {t('share')}
      <Switch
        checked={on}
        disabled={setShare.isPending}
        onCheckedChange={(next) => (next ? setAsking(true) : setShare.mutate(false))}
      />
      {asking && (
        <DatabaseShareConfirm
          onClose={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            setShare.mutate(true);
          }}
        />
      )}
    </label>
  );
}
