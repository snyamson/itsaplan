'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

// The private link is shown here and nowhere else until the team answers: no email goes to
// an address a stranger typed.
export default function PublicSent({ token }: { token: string }) {
  const t = useTranslations('pro.forms');
  return (
    <div className="space-y-3 rounded-md border border-border/60 p-4">
      <p className="text-sm font-medium">{t('sent')}</p>
      <p className="text-sm text-muted-foreground">{t('keepLink')}</p>
      <Button asChild size="sm">
        <Link href={`/p/requests/${token}`}>{t('openRequest')}</Link>
      </Button>
    </div>
  );
}
