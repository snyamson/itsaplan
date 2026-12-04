'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import { MIN_PASSWORD } from './VaultCreateForm';
import VaultSecretInput from './VaultSecretInput';
import VaultSettingsSection from './VaultSettingsSection';
import { useVault } from './vaultContext';

export default function VaultPasswordSettings({
  onRecoveryCode,
}: {
  onRecoveryCode: (code: string) => void;
}) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const action = useVaultAction();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');

  return (
    <VaultSettingsSection title={t('changePassword')}>
      <VaultSecretInput label={t('currentPassword')} value={current} onChange={setCurrent} />
      <VaultSecretInput label={t('newPassword')} value={next} onChange={setNext} />
      {action.error && <p className="text-sm text-destructive">{action.error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={action.busy || !current || !next}
          onClick={() => {
            if (next.length < MIN_PASSWORD) return action.setError(t('passwordShort'));
            void action.run(async () => {
              await store.changePassword(current, next);
              setCurrent('');
              setNext('');
              toast.success(t('saved'));
            });
          }}
        >
          {t('changePassword')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={action.busy || !current}
          onClick={() =>
            void action.run(async () => onRecoveryCode(await store.newRecoveryCode(current)))
          }
        >
          {t('newCode')}
        </Button>
      </div>
    </VaultSettingsSection>
  );
}
