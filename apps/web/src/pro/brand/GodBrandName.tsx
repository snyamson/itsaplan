'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import SettingsRow from '@/components/common/page/SettingsRow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { APP_NAME } from '@/utils/app';
import { useSetBrandName } from './brand.service';

export default function GodBrandName({ name }: { name: string }) {
  const t = useTranslations('pro.brand');
  const tCommon = useTranslations('common');
  const update = useSetBrandName();
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? name;
  const dirty = text !== null && text.trim() !== name;

  async function save() {
    try {
      await update.mutateAsync(shown);
      setText(null);
      toast.success(t('saved'));
    } catch {
      // The failure already surfaced through the global mutation error toast.
    }
  }

  return (
    <SettingsRow
      title={t('name')}
      description={t('nameHint', { product: APP_NAME })}
      control={
        <form
          className="flex shrink-0 items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (dirty) void save();
          }}
        >
          <Input
            className="w-40 sm:w-72"
            dir="auto"
            maxLength={60}
            aria-label={t('name')}
            placeholder={APP_NAME}
            value={shown}
            disabled={update.isPending}
            onChange={(event) => setText(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={!dirty || update.isPending}>
            {tCommon('save')}
          </Button>
        </form>
      }
    />
  );
}
