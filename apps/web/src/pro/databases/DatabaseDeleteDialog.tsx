'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { databaseUsage } from './databases.service';

export default function DatabaseDeleteDialog({
  projectKey,
  databaseId,
  onClose,
  onDelete,
}: {
  projectKey: string;
  databaseId: number;
  onClose: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations('pro.databases');
  const usage = useQuery({
    queryKey: ['pro', 'database-usage', projectKey, databaseId],
    queryFn: () => databaseUsage(projectKey, databaseId),
    gcTime: 0,
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader className="text-start">
          <DialogTitle>{t('deleteTitle')}</DialogTitle>
          <DialogDescription>
            {t('deleteBody', { pages: usage.data?.pages ?? 0 })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" variant="destructive" disabled={!usage.data} onClick={onDelete}>
            {t('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
