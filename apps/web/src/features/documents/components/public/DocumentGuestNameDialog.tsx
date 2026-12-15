'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { GUEST_NAME_MAX } from '../../hooks/useGuestIdentity';

// Asks a guest what to call them before their first comment. The name shows beside what they
// write, with a Guest label, and stays in this browser.
export default function DocumentGuestNameDialog({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('documents.guest');
  const [value, setValue] = useState(initial);
  const name = value.replace(/\s+/g, ' ').trim();

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (name) onSave(name);
          }}
        >
          <DialogHeader className="text-start">
            <DialogTitle>{t('nameTitle')}</DialogTitle>
            <DialogDescription>{t('nameHint')}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            dir="auto"
            value={value}
            maxLength={GUEST_NAME_MAX}
            aria-label={t('nameLabel')}
            placeholder={t('nameLabel')}
            onChange={(event) => setValue(event.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t('nameCancel')}
            </Button>
            <Button type="submit" disabled={!name}>
              {t('nameSave')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
