'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import VaultCopies from './VaultCopies';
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
  const [help, setHelp] = useState<'recover' | 'copies' | null>(null);
  const [codeHidden, setCodeHidden] = useState(false);
  const locked = store.state === 'locked';

  // A code left on a screen nobody is at would open the vault for whoever comes by.
  useEffect(() => {
    if (!locked || !code) return;
    setCode('');
    setCodeHidden(true);
  }, [locked, code]);

  if (failed) return <p className="text-sm text-destructive">{t('loadError')}</p>;
  // Shown over whatever state the vault is in, until the person says it is saved.
  if (code && !locked) return <VaultRecoveryCode code={code} onDone={() => setCode('')} />;
  if (store.state === 'loading') return null;
  if (store.state === 'absent') return <VaultCreateForm onCreated={setCode} />;
  if (store.state === 'unlocked') {
    return (
      <>
        {codeHidden && <p className="mb-3 rounded-md bg-muted p-3 text-sm">{t('codeHidden')}</p>}
        <VaultOpen
          onRecoveryCode={(next) => {
            setCodeHidden(false);
            setCode(next);
          }}
        />
      </>
    );
  }
  if (help === 'recover') return <VaultRecoverForm onBack={() => setHelp(null)} />;
  if (help === 'copies') return <VaultCopies onBack={() => setHelp(null)} />;
  return <VaultUnlockForm onForgot={() => setHelp('recover')} onCopies={() => setHelp('copies')} />;
}
