'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useVaultCopy } from './useVaultCopy';

// One value of an entry, to read and copy. A secret one stays masked until asked for.
export default function VaultField({
  label,
  value,
  secret = false,
}: {
  label: string;
  value: string;
  secret?: boolean;
}) {
  const t = useTranslations('pro.vault');
  const copy = useVaultCopy();
  const [shown, setShown] = useState(false);

  return (
    <div className="flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm break-all whitespace-pre-wrap" dir="auto">
          {secret && !shown ? '••••••••••' : value}
        </p>
      </div>
      {secret && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t(shown ? 'hide' : 'show')}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff /> : <Eye />}
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`${t('copy')} ${label}`}
        onClick={() => void copy(value)}
      >
        <Copy />
      </Button>
    </div>
  );
}
