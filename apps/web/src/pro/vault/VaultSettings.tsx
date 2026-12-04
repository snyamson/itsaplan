'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import VaultDataSettings from './VaultDataSettings';
import VaultLockingSettings from './VaultLockingSettings';
import VaultPasswordSettings from './VaultPasswordSettings';

export default function VaultSettings({
  onBack,
  onRecoveryCode,
}: {
  onBack: () => void;
  onRecoveryCode: (code: string) => void;
}) {
  const t = useTranslations('pro.vault');

  return (
    <div className="max-w-xl space-y-4">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label={t('back')} onClick={onBack}>
          <ArrowLeft className="rtl:-scale-x-100" />
        </Button>
        <h2 className="text-base font-semibold">{t('settings')}</h2>
      </div>
      <VaultLockingSettings />
      <VaultPasswordSettings onRecoveryCode={onRecoveryCode} />
      <VaultDataSettings />
    </div>
  );
}
