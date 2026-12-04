'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  DEFAULT_PASSPHRASE,
  DEFAULT_PASSWORD,
  generatePassphrase,
  generatePassword,
} from './vaultGenerator';

export default function VaultPasswordGenerator({ onUse }: { onUse: (password: string) => void }) {
  const t = useTranslations('pro.vault');
  const [length, setLength] = useState(DEFAULT_PASSWORD.length);
  const [symbols, setSymbols] = useState(true);
  const [words, setWords] = useState(false);

  const generate = () =>
    onUse(
      words
        ? generatePassphrase(DEFAULT_PASSPHRASE)
        : generatePassword({
            ...DEFAULT_PASSWORD,
            length: Math.min(128, Math.max(8, length || DEFAULT_PASSWORD.length)),
            symbols,
          }),
    );

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md bg-muted p-2">
      <Button type="button" variant="secondary" size="sm" onClick={generate}>
        {t('generate')}
      </Button>
      <Label className="flex items-center gap-1.5">
        <Switch checked={words} onCheckedChange={setWords} />
        {t('passphrase')}
      </Label>
      {!words && (
        <>
          <Label className="flex items-center gap-1.5">
            {t('length')}
            <Input
              type="number"
              min={8}
              max={128}
              className="h-8 w-20"
              value={length}
              onChange={(event) => setLength(Number(event.target.value))}
            />
          </Label>
          <Label className="flex items-center gap-1.5">
            <Switch checked={symbols} onCheckedChange={setSymbols} />
            {t('symbols')}
          </Label>
        </>
      )}
    </div>
  );
}
