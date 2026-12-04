'use client';

import { createContext, useContext } from 'react';
import type { VaultPreferences } from './vaultPreferences';
import type { VaultStore } from './vaultStore';

export const VaultContext = createContext<{
  store: VaultStore;
  preferences: VaultPreferences;
  setPreferences: (preferences: VaultPreferences) => void;
} | null>(null);

export function useVault() {
  const vault = useContext(VaultContext);
  if (!vault) throw new Error('No vault here');
  return vault;
}
