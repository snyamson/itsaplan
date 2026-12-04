'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { WrongSecretError } from './vaultCrypto';

// Runs one slow step of a form and keeps its failure as a message to show.
export function useVaultAction(wrongSecret?: string) {
  const t = useTranslations('pro.vault');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (failure) {
      setError(
        failure instanceof WrongSecretError ? (wrongSecret ?? t('wrongPassword')) : t('error'),
      );
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
