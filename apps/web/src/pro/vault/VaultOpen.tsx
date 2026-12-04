'use client';

import { useState } from 'react';
import VaultItemForm from './VaultItemForm';
import VaultItemView from './VaultItemView';
import VaultList from './VaultList';
import VaultSettings from './VaultSettings';
import { useVault } from './vaultContext';
import { newItem, visibleItems, type VaultItem } from './vaultItems';

type View =
  | { name: 'list' }
  | { name: 'settings' }
  | { name: 'item'; id: string }
  | { name: 'edit'; item: VaultItem };

// The unlocked vault. It unmounts on lock, so nothing it holds outlives the lock.
export default function VaultOpen({ onRecoveryCode }: { onRecoveryCode: (code: string) => void }) {
  const { store } = useVault();
  const [view, setView] = useState<View>({ name: 'list' });
  const list = () => setView({ name: 'list' });
  const open = (id: string) => setView({ name: 'item', id });

  if (view.name === 'settings') {
    return <VaultSettings onBack={list} onRecoveryCode={onRecoveryCode} />;
  }
  if (view.name === 'edit') {
    const stored = visibleItems(store.contents).some((item) => item.id === view.item.id);
    return (
      <VaultItemForm
        item={view.item}
        onSaved={open}
        onCancel={() => (stored ? open(view.item.id) : list())}
      />
    );
  }
  const item =
    view.name === 'item'
      ? visibleItems(store.contents).find((found) => found.id === view.id)
      : undefined;
  if (item) {
    return (
      <VaultItemView item={item} onBack={list} onEdit={() => setView({ name: 'edit', item })} />
    );
  }
  return (
    <VaultList
      onOpen={open}
      onNew={(kind) => setView({ name: 'edit', item: newItem({ kind }) })}
      onSettings={() => setView({ name: 'settings' })}
    />
  );
}
