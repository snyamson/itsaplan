'use client';

import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';

export default function PublicUnavailable({ failed }: { failed: boolean }) {
  const t = useTranslations('pro.forms');
  if (!failed) return <Skeleton className="h-64 w-full" />;
  return <p className="text-sm text-muted-foreground">{t('unavailable')}</p>;
}
