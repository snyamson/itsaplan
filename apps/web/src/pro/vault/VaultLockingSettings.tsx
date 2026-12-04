'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import VaultSettingsSection from './VaultSettingsSection';
import VaultTextField from './VaultTextField';
import { useVault } from './vaultContext';
import { cleanPreferences } from './vaultPreferences';

const FIELDS = ['idleMinutes', 'hiddenMinutes', 'clipboardSeconds'] as const;

export default function VaultLockingSettings() {
  const t = useTranslations('pro.vault');
  const { preferences, setPreferences } = useVault();
  const [draft, setDraft] = useState({
    idleMinutes: String(preferences.idleMinutes),
    hiddenMinutes: String(preferences.hiddenMinutes),
    clipboardSeconds: String(preferences.clipboardSeconds),
  });

  return (
    <VaultSettingsSection title={t('locking')}>
      {FIELDS.map((field) => (
        <VaultTextField
          key={field}
          label={t(field)}
          value={draft[field]}
          onChange={(value) => setDraft((current) => ({ ...current, [field]: value }))}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setPreferences(
            cleanPreferences({
              idleMinutes: Number(draft.idleMinutes),
              hiddenMinutes: Number(draft.hiddenMinutes),
              clipboardSeconds: Number(draft.clipboardSeconds),
            }),
          );
          toast.success(t('saved'));
        }}
      >
        {t('save')}
      </Button>
    </VaultSettingsSection>
  );
}
