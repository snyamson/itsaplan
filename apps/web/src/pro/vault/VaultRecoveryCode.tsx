'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useVaultCopy } from './useVaultCopy';
import VaultGate from './VaultGate';

export default function VaultRecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
  const t = useTranslations('pro.vault');
  const copy = useVaultCopy();
  const [saved, setSaved] = useState(false);

  return (
    <VaultGate title={t('recoveryTitle')} hint={t('recoveryHint')}>
      <p className="rounded-md bg-muted p-3 text-center font-mono text-sm break-all" dir="ltr">
        {code}
      </p>
      <Button type="button" variant="outline" className="w-full" onClick={() => void copy(code)}>
        {t('copy')}
      </Button>
      <div className="flex items-center gap-2">
        <Checkbox
          id="vault-recovery-saved"
          checked={saved}
          onCheckedChange={(value) => setSaved(value === true)}
        />
        <Label htmlFor="vault-recovery-saved">{t('recoverySaved')}</Label>
      </div>
      <Button type="button" className="w-full" disabled={!saved} onClick={onDone}>
        {t('continue')}
      </Button>
    </VaultGate>
  );
}
