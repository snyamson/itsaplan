'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { copyText } from '@/utils/clipboard';
import { clearClipboard } from './clearClipboard';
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
      clearing = window.setTimeout(clearClipboard, preferences.clipboardSeconds * 1000);
    },
    [preferences.clipboardSeconds, t],
  );
}
