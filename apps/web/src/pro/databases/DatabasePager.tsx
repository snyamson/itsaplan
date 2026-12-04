'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function DatabasePager({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  const t = useTranslations('pro.databases');

  return (
    <div className="flex items-center gap-1 text-xs text-muted-foreground">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t('previous')}
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="rtl:-scale-x-100" />
      </Button>
      {t('pageOf', { page: page + 1, pages })}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t('next')}
        disabled={page === pages - 1}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight className="rtl:-scale-x-100" />
      </Button>
    </div>
  );
}
