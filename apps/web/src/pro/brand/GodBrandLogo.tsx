'use client';

import { useRef, type ChangeEvent } from 'react';
import { toast } from 'sonner';
import { Trash2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import SettingsRow from '@/components/common/page/SettingsRow';
import { Button } from '@/components/ui/button';
import { useRemoveBrandLogo, useUploadBrandLogo } from './brand.service';
import BrandMark from './BrandMark';

export default function GodBrandLogo({ hasLogo }: { hasLogo: boolean }) {
  const t = useTranslations('pro.brand');
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadBrandLogo();
  const remove = useRemoveBrandLogo();
  const busy = upload.isPending || remove.isPending;

  // A failure surfaces through the global mutation error toast.
  const saved = { onSuccess: () => toast.success(t('saved')) };

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) upload.mutate(file, saved);
  }

  return (
    <SettingsRow
      title={t('logo')}
      description={t('logoHint')}
      control={
        <div className="flex shrink-0 items-center gap-2">
          <BrandMark className="size-9" />
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label={t('logo')}
            className="hidden"
            onChange={onPick}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <Upload />
            {t(hasLogo ? 'change' : 'upload')}
          </Button>
          {hasLogo && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => remove.mutate(undefined, saved)}
            >
              <Trash2 />
              {t('remove')}
            </Button>
          )}
        </div>
      }
    />
  );
}
