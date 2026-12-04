'use client';

import { ArrowLeft, Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultAction } from './useVaultAction';
import VaultConfirmButton from './VaultConfirmButton';
import VaultField from './VaultField';
import VaultTotpCode from './VaultTotpCode';
import { useVault } from './vaultContext';
import { tombstone, type VaultItem } from './vaultItems';

export default function VaultItemView({
  item,
  onBack,
  onEdit,
}: {
  item: VaultItem;
  onBack: () => void;
  onEdit: () => void;
}) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const action = useVaultAction();
  const remove = () =>
    void action.run(async () => {
      await store.update((contents) => ({
        items: contents.items.map((other) => (other.id === item.id ? tombstone(other) : other)),
      }));
      onBack();
    });

  return (
    <div className="max-w-xl space-y-4">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label={t('back')} onClick={onBack}>
          <ArrowLeft className="rtl:-scale-x-100" />
        </Button>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold" dir="auto">
          {item.title || t('untitled')}
        </h2>
        <Button type="button" variant="outline" onClick={onEdit}>
          <Pencil />
          {t('edit')}
        </Button>
      </div>
      <div className="space-y-3 rounded-lg border p-4">
        {item.username && <VaultField label={t('username')} value={item.username} />}
        {item.password && <VaultField label={t('password')} value={item.password} secret />}
        {item.totp && <VaultTotpCode secret={item.totp} />}
        {item.urls.map((url) => (
          <VaultField key={url} label={t('website')} value={url} />
        ))}
        {item.notes && (
          <VaultField label={t('noteText')} value={item.notes} secret={item.kind === 'note'} />
        )}
        {item.tags.length > 0 && <VaultField label={t('tags')} value={item.tags.join(', ')} />}
      </div>
      {item.history && item.history.length > 0 && (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm">{t('history')}</summary>
          <div className="mt-3 space-y-3">
            {item.history.map((entry) => (
              <VaultField
                key={entry.changedAt}
                label={new Date(entry.changedAt).toLocaleDateString()}
                value={entry.value}
                secret
              />
            ))}
          </div>
        </details>
      )}
      {action.error && <p className="text-sm text-destructive">{action.error}</p>}
      <VaultConfirmButton
        label={t('remove')}
        confirm={t('confirmRemove')}
        disabled={action.busy}
        onConfirm={remove}
      />
    </div>
  );
}
