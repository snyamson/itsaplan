'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useVaultAction } from './useVaultAction';
import VaultPasswordGenerator from './VaultPasswordGenerator';
import VaultSecretInput from './VaultSecretInput';
import VaultTextField from './VaultTextField';
import { useVault } from './vaultContext';
import { updateItem, type VaultItem } from './vaultItems';
import { parseTotp } from './vaultTotp';

const list = (text: string, by: RegExp) =>
  text
    .split(by)
    .map((part) => part.trim())
    .filter(Boolean);

export default function VaultItemForm({
  item,
  onSaved,
  onCancel,
}: {
  item: VaultItem;
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const action = useVaultAction();
  const [draft, setDraft] = useState(item);
  const [urls, setUrls] = useState(item.urls.join(' '));
  const [tags, setTags] = useState(item.tags.join(', '));
  const set = (patch: Partial<VaultItem>) => setDraft((current) => ({ ...current, ...patch }));
  const login = item.kind === 'login';

  const save = () => {
    if (draft.totp.trim()) {
      try {
        parseTotp(draft.totp);
      } catch {
        return action.setError(t('badTotp'));
      }
    }
    const patch = {
      title: draft.title.trim(),
      username: draft.username,
      password: draft.password,
      notes: draft.notes,
      totp: draft.totp.trim(),
      favourite: draft.favourite,
      urls: list(urls, /\s+/),
      tags: list(tags, /,/),
    };
    void action.run(async () => {
      await store.update((contents) => {
        const found = contents.items.find((other) => other.id === item.id);
        const next = updateItem(found ?? item, patch);
        return {
          items: found
            ? contents.items.map((other) => (other.id === item.id ? next : other))
            : [...contents.items, next],
        };
      });
      onSaved(item.id);
    });
  };

  return (
    <form
      className="max-w-xl space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <VaultTextField label={t('name')} value={draft.title} onChange={(title) => set({ title })} />
      {login && (
        <>
          <VaultTextField
            label={t('username')}
            value={draft.username}
            onChange={(username) => set({ username })}
          />
          <VaultSecretInput
            label={t('password')}
            value={draft.password}
            onChange={(password) => set({ password })}
          />
          <VaultPasswordGenerator onUse={(password) => set({ password })} />
          <VaultSecretInput
            label={t('totp')}
            value={draft.totp}
            onChange={(totp) => set({ totp })}
          />
          <VaultTextField label={t('website')} value={urls} onChange={setUrls} />
        </>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="vault-notes">{t('noteText')}</Label>
        <Textarea
          id="vault-notes"
          dir="auto"
          rows={login ? 3 : 8}
          value={draft.notes}
          onChange={(event) => set({ notes: event.target.value })}
        />
      </div>
      <VaultTextField label={t('tags')} value={tags} onChange={setTags} />
      <Label className="flex items-center gap-2">
        <Switch checked={draft.favourite} onCheckedChange={(favourite) => set({ favourite })} />
        {t('favourite')}
      </Label>
      {action.error && <p className="text-sm text-destructive">{action.error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={action.busy}>
          {t('save')}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
