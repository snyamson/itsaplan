'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useVaultAction } from './useVaultAction';
import VaultConfirmButton from './VaultConfirmButton';
import VaultSecretInput from './VaultSecretInput';
import VaultSettingsSection from './VaultSettingsSection';
import { useVault } from './vaultContext';
import { importCsv } from './vaultCsv';
import { tombstone, visibleItems } from './vaultItems';

const MAX_FILE = 5 * 1024 * 1024;

export default function VaultDataSettings() {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const action = useVaultAction();
  const [backup, setBackup] = useState<File | null>(null);
  const [password, setPassword] = useState('');

  const read = async (file: File) => {
    if (file.size > MAX_FILE) throw new Error('too large');
    return file.text();
  };
  const added = (count: number) => toast.success(t('imported', { count }));

  const importFile = (file: File) =>
    void action.run(async () => {
      const { items } = importCsv(await read(file));
      if (items.length === 0) return action.setError(t('importFailed'));
      await store.update((contents) => ({ items: [...contents.items, ...items] }));
      added(items.length);
    });

  const download = () => {
    const sealed = store.encryptedBackup();
    if (!sealed) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(sealed)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `vault-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <>
      <VaultSettingsSection title={t('importCsv')} hint={t('importCsvHint')}>
        <Input
          type="file"
          accept=".csv,text/csv"
          aria-label={t('importCsv')}
          disabled={action.busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) importFile(file);
          }}
        />
      </VaultSettingsSection>
      <VaultSettingsSection title={t('backup')} hint={t('backupHint')}>
        <Button type="button" variant="outline" onClick={download}>
          {t('downloadBackup')}
        </Button>
        <Label htmlFor="vault-backup">{t('importBackup')}</Label>
        <Input
          id="vault-backup"
          type="file"
          accept=".json,application/json"
          onChange={(event) => setBackup(event.target.files?.[0] ?? null)}
        />
        {backup && (
          <>
            <VaultSecretInput label={t('backupPassword')} value={password} onChange={setPassword} />
            <Button
              type="button"
              variant="outline"
              disabled={action.busy || !password}
              onClick={() =>
                void action.run(async () => {
                  added(await store.importBackup(JSON.parse(await read(backup)), password));
                  setPassword('');
                })
              }
            >
              {t('importBackup')}
            </Button>
          </>
        )}
      </VaultSettingsSection>
      {action.error && <p className="text-sm text-destructive">{action.error}</p>}
      <VaultSettingsSection title={t('removeAll')} hint={t('removeAllHint')}>
        <VaultConfirmButton
          label={t('removeAll')}
          confirm={t('confirmRemove')}
          disabled={action.busy || visibleItems(store.contents).length === 0}
          onConfirm={() =>
            void action.run(() =>
              store.update((contents) => ({ items: contents.items.map(tombstone) })),
            )
          }
        />
      </VaultSettingsSection>
    </>
  );
}
