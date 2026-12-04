'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { copyText } from '@/utils/clipboard';
import { useVault } from './vaultContext';

// One timer for the whole app: only the last copy needs clearing.
let clearing = 0;

export function useVaultCopy() {
  const t = useTranslations('pro.vault');
  const { preferences } = useVault();
  return useCallback(
    async (value: string) => {
      if (!(await copyText(value))) {
        toast.error(t('error'));
        return;
      }
      toast.success(t('copied', { seconds: preferences.clipboardSeconds }));
      window.clearTimeout(clearing);
      clearing = window.setTimeout(async () => {
        try {
          // Left alone when something else has been copied since.
          if ((await navigator.clipboard.readText()) !== value) return;
        } catch {
          // The browser would not let the page read it, so it is cleared all the same.
        }
        await navigator.clipboard.writeText('').catch(() => {});
      }, preferences.clipboardSeconds * 1000);
    },
    [preferences.clipboardSeconds, t],
  );
}
