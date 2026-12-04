'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import { MIN_PASSWORD } from './VaultCreateForm';
import VaultGate from './VaultGate';
import VaultSecretInput from './VaultSecretInput';
import { useVault } from './vaultContext';

export default function VaultRecoverForm({ onBack }: { onBack: () => void }) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const action = useVaultAction(t('wrongCode'));

  return (
    <VaultGate title={t('useRecovery')}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (password.length < MIN_PASSWORD) return action.setError(t('passwordShort'));
          void action.run(async () => {
            await store.recover(code, password);
            onBack();
          });
        }}
      >
        <VaultSecretInput label={t('recoveryCode')} value={code} onChange={setCode} />
        <VaultSecretInput label={t('newPassword')} value={password} onChange={setPassword} />
        {action.error && <p className="text-sm text-destructive">{action.error}</p>}
        <Button type="submit" className="w-full" disabled={action.busy || !code}>
          {t('recover')}
        </Button>
      </form>
      <Button type="button" variant="link" size="sm" onClick={onBack}>
        {t('back')}
      </Button>
    </VaultGate>
  );
}
