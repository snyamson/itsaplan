'use client';

import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultCopy } from './useVaultCopy';
import { formatCode, parseTotp, totp } from './vaultTotp';

export default function VaultTotpCode({ secret }: { secret: string }) {
  const t = useTranslations('pro.vault');
  const copy = useVaultCopy();
  const [now, setNow] = useState<{ code: string; remaining: number } | null | 'bad'>(null);

  useEffect(() => {
    let live = true;
    const tick = async () => {
      try {
        const next = await totp(parseTotp(secret));
        if (live) setNow(next);
      } catch {
        if (live) setNow('bad');
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 1000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [secret]);

  if (!now) return null;
  if (now === 'bad') return <p className="text-sm text-destructive">{t('badTotp')}</p>;

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1">
        <p className="text-xs text-muted-foreground">{t('totp')}</p>
        <p className="font-mono text-lg tabular-nums" dir="ltr">
          {formatCode(now.code)}
        </p>
      </div>
      <span className="text-xs text-muted-foreground tabular-nums">{now.remaining}s</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`${t('copy')} ${t('totp')}`}
        onClick={() => void copy(now.code)}
      >
        <Copy />
      </Button>
    </div>
  );
}
