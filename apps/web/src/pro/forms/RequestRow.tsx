'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { FormRequest } from './forms.service';

export default function RequestRow({
  request,
  onOpen,
}: {
  request: FormRequest;
  onOpen: () => void;
}) {
  const t = useTranslations('pro.forms');
  const format = useFormatter();
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 p-4 text-start hover:bg-muted/60"
    >
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-sm font-medium">
          {request.subject}
        </span>
        <span dir="auto" className="block truncate text-xs text-muted-foreground">
          {request.name}
        </span>
      </span>
      {request.status !== 'waiting' && (
        <Badge variant="secondary">{t(`status.${request.status}`)}</Badge>
      )}
      <span className="text-xs text-muted-foreground">
        {format.dateTime(new Date(request.createdAt), { dateStyle: 'medium' })}
      </span>
    </button>
  );
}
