'use client';

import { Ban, Check, LoaderCircle, Undo2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { RunStatus } from './workflows.service';

const ICONS = {
  success: { Icon: Check, className: 'text-green-500' },
  running: { Icon: LoaderCircle, className: 'animate-spin text-foreground' },
  failed: { Icon: X, className: 'text-destructive' },
  canceled: { Icon: Ban, className: 'text-muted-foreground' },
  sent_back: { Icon: Undo2, className: 'text-warning' },
};

export default function WorkflowStatus({ status }: { status: RunStatus }) {
  const t = useTranslations('settings.schedules.runStatus');
  const preview = useTranslations('sections.previews.workflows');
  const { Icon, className } = ICONS[status];
  const label = status === 'sent_back' ? preview('sendBack') : t(status);
  return (
    <span role="img" aria-label={label} title={label} className="shrink-0">
      <Icon className={cn('size-3.5', className)} />
    </span>
  );
}
