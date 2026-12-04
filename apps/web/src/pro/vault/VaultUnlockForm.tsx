'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import VaultGate from './VaultGate';
import VaultSecretInput from './VaultSecretInput';
import { useVault } from './vaultContext';

export default function VaultUnlockForm({
  onForgot,
  onCopies,
}: {
  onForgot: () => void;
  onCopies: () => void;
}) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const [password, setPassword] = useState('');
  const action = useVaultAction();

  return (
    <VaultGate title={t('unlockTitle')}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (password) void action.run(() => store.unlock(password));
        }}
      >
        <VaultSecretInput
          label={t('masterPassword')}
          value={password}
          onChange={setPassword}
          autoFocus
        />
        {action.error && <p className="text-sm text-destructive">{action.error}</p>}
        <Button type="submit" className="w-full" disabled={action.busy || !password}>
          {t('unlock')}
        </Button>
      </form>
      <Button type="button" variant="link" size="sm" onClick={onForgot}>
        {t('useRecovery')}
      </Button>
      <Button type="button" variant="link" size="sm" onClick={onCopies}>
        {t('restoreCopy')}
      </Button>
    </VaultGate>
  );
}
