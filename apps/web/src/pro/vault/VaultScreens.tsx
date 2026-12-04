'use client';

import { useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import VaultCreateForm from './VaultCreateForm';
import VaultOpen from './VaultOpen';
import VaultRecoverForm from './VaultRecoverForm';
import VaultRecoveryCode from './VaultRecoveryCode';
import VaultUnlockForm from './VaultUnlockForm';
import { useVault } from './vaultContext';

export default function VaultScreens({ failed }: { failed: boolean }) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot);
  const [code, setCode] = useState('');
  const [forgot, setForgot] = useState(false);

  if (failed) return <p className="text-sm text-destructive">{t('loadError')}</p>;
  // Shown over whatever state the vault is in, until the person says it is saved.
  if (code) return <VaultRecoveryCode code={code} onDone={() => setCode('')} />;
  if (store.state === 'loading') return null;
  if (store.state === 'absent') return <VaultCreateForm onCreated={setCode} />;
  if (store.state === 'unlocked') return <VaultOpen onRecoveryCode={setCode} />;
  return forgot ? (
    <VaultRecoverForm onBack={() => setForgot(false)} />
  ) : (
    <VaultUnlockForm onForgot={() => setForgot(true)} />
  );
}
