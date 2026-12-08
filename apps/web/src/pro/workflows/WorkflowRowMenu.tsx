'use client';

import { MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePermissions } from '@/hooks/usePermissions';
import type { WorkflowAction } from './WorkflowRow';

export default function WorkflowRowMenu({
  hasWebhook,
  onAction,
}: {
  hasWebhook: boolean;
  onAction: (action: WorkflowAction) => void;
}) {
  const t = useTranslations('pro.workflows');
  const tCommon = useTranslations('common');
  const schedules = useTranslations('settings.schedules');
  const { can } = usePermissions();
  const edits = can('agent_schedules', 'edit');
  const deletes = can('agent_schedules', 'delete');
  if (!edits && !deletes) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={schedules('moreActions')}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {edits && (
          <DropdownMenuItem onSelect={() => onAction('edit')}>{t('edit')}</DropdownMenuItem>
        )}
        {edits && hasWebhook && (
          <DropdownMenuItem onSelect={() => onAction('webhook')}>
            {t('newWebhook')}
          </DropdownMenuItem>
        )}
        {deletes && (
          <DropdownMenuItem variant="destructive" onSelect={() => onAction('delete')}>
            {tCommon('delete')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
