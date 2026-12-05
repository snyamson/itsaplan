'use client';

import { useState } from 'react';
import { ArrowUpRight, RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useWebsiteStudio } from './useWebsiteStudio';

export default function WebsitePage() {
  const t = useTranslations('pro.website');
  const url = useWebsiteStudio();
  // A new key loads the frame again from its first address.
  const [load, setLoad] = useState(0);

  if (!url) return <p className="p-6 text-sm text-muted-foreground">{t('unavailable')}</p>;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-1.5">
        {/* Sign-in pages refuse to load in a frame, whatever the method. */}
        <p className="truncate text-xs text-muted-foreground">{t('signInHint')}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ms-auto"
          onClick={() => setLoad((count) => count + 1)}
        >
          <RotateCw />
          {t('reload')}
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href={url} target="_blank" rel="noreferrer">
            {t('openInTab')}
            <ArrowUpRight className="rtl:-scale-x-100" />
          </a>
        </Button>
      </div>
      <iframe
        key={load}
        src={url}
        title={t('title')}
        className="min-h-0 w-full flex-1"
        // Another origin keeps its own storage and scripts; it may not move this page.
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
        allow="clipboard-read; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}
