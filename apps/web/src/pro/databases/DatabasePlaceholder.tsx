'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function DatabasePlaceholder() {
  const t = useTranslations('pro.databases');

  return (
    <p className="flex items-center gap-2 rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">
      <Lock className="size-4" />
      {t('unavailable')}
    </p>
  );
}
