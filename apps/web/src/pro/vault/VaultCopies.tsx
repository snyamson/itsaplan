'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import VaultConfirmButton from './VaultConfirmButton';
import VaultGate from './VaultGate';
import { useVault } from './vaultContext';
import type { VaultCopy } from './vaultStore';

// Reached from the locked screen, since a vault someone replaced no longer opens.
export default function VaultCopies({ onBack }: { onBack: () => void }) {
  const t = useTranslations('pro.vault');
  const locale = useLocale();
  const { store } = useVault();
  const action = useVaultAction();
  const [copies, setCopies] = useState<VaultCopy[] | null>(null);

  useEffect(() => {
    let live = true;
    void store
      .copies()
      .then((found) => live && setCopies(found))
      .catch(() => live && setCopies([]));
    return () => {
      live = false;
    };
  }, [store]);

  const written = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <VaultGate title={t('restoreCopy')} hint={t('restoreHint')}>
      {copies?.length === 0 && <p className="text-sm text-muted-foreground">{t('noCopies')}</p>}
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {copies?.map((copy) => (
          <div key={copy.version} className="flex items-center justify-between gap-2 text-sm">
            <span>{written.format(new Date(copy.savedAt))}</span>
            <VaultConfirmButton
              label={t('restore')}
              confirm={t('confirmRestore')}
              disabled={action.busy}
              onConfirm={() =>
                void action.run(async () => {
                  await store.restore(copy.version);
                  onBack();
                })
              }
            />
          </div>
        ))}
      </div>
      {action.error && <p className="text-sm text-destructive">{action.error}</p>}
      <Button type="button" variant="link" size="sm" onClick={onBack}>
        {t('back')}
      </Button>
    </VaultGate>
  );
}
