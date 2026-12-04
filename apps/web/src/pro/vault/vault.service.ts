'use client';

import { ApiError, request } from '@/lib/api/core/client';
import type { VaultFile } from './vaultCrypto';
import { VaultConflictError, type VaultCopy, type VaultStorage } from './vaultStore';

// Not read through react-query: nothing about the vault is kept in a shared cache.
export const vaultApiStorage: VaultStorage = {
  read: () => request<{ file: VaultFile | null; version: number }>('/vault'),
  history: () => request<VaultCopy[]>('/vault/history'),
  copy: async (version) => (await request<{ file: VaultFile }>(`/vault/history/${version}`)).file,
  write: async (file, version) => {
    try {
      const saved = await request<{ version: number }>('/vault', {
        method: 'PUT',
        body: JSON.stringify({ version, file }),
      });
      return saved.version;
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) throw new VaultConflictError();
      throw error;
    }
  },
};
