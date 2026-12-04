'use client';

import { useTranslations } from 'next-intl';

export default function DatabaseNeedsColumn() {
  const t = useTranslations('pro.databases');

  return (
    <p className="rounded-lg bg-muted px-3 py-3 text-sm text-muted-foreground">
      {t('needsColumn')}
    </p>
  );
}
