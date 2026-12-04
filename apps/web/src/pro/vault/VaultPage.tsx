'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { useVaultAutoLock } from './useVaultAutoLock';
import VaultScreens from './VaultScreens';
import { vaultApiStorage } from './vault.service';
import { VaultContext } from './vaultContext';
import { readPreferences, writePreferences, type VaultPreferences } from './vaultPreferences';
import { VaultStore } from './vaultStore';

export default function VaultPage() {
  const t = useTranslations('pro.vault');
  const [store] = useState(() => new VaultStore(vaultApiStorage));
  const [preferences, setPreferences] = useState(readPreferences);
  const [failed, setFailed] = useState(false);
  useVaultAutoLock(store, preferences);

  useEffect(() => {
    void store.load().catch(() => setFailed(true));
    // Leaving the page locks the vault.
    return () => store.lock();
  }, [store]);

  const value = useMemo(
    () => ({
      store,
      preferences,
      setPreferences: (next: VaultPreferences) => {
        writePreferences(next);
        setPreferences(next);
      },
    }),
    [store, preferences],
  );

  return (
    <SectionPageView title={t('title')} description={t('description')} wide>
      <VaultContext.Provider value={value}>
        <VaultScreens failed={failed} />
      </VaultContext.Provider>
    </SectionPageView>
  );
}
