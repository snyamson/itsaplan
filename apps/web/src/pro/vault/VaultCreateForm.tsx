'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import VaultGate from './VaultGate';
import VaultSecretInput from './VaultSecretInput';
import { useVault } from './vaultContext';

export const MIN_PASSWORD = 10;

export default function VaultCreateForm({ onCreated }: { onCreated: (code: string) => void }) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const action = useVaultAction();

  const submit = () => {
    if (password.length < MIN_PASSWORD) return action.setError(t('passwordShort'));
    if (password !== confirm) return action.setError(t('passwordMismatch'));
    void action.run(async () => onCreated(await store.create(password)));
  };

  return (
    <VaultGate title={t('createTitle')} hint={t('createHint')}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <VaultSecretInput label={t('masterPassword')} value={password} onChange={setPassword} />
        <VaultSecretInput label={t('confirmPassword')} value={confirm} onChange={setConfirm} />
        {action.error && <p className="text-sm text-destructive">{action.error}</p>}
        <Button type="submit" className="w-full" disabled={action.busy}>
          {t('create')}
        </Button>
      </form>
    </VaultGate>
  );
}
