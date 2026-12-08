'use client';

import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const MAX_FILES = 3;
const MAX_BYTES = 5 * 1024 * 1024;

export default function PublicFiles({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const t = useTranslations('pro.forms');

  function pick(input: HTMLInputElement) {
    const picked = [...(input.files ?? [])];
    const refused = picked.length > MAX_FILES || picked.some((file) => file.size > MAX_BYTES);
    input.setCustomValidity(refused ? t('filesHint') : '');
    input.reportValidity();
    onChange(refused ? [] : picked);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="attachments">{t('files')}</Label>
      <Input
        id="attachments"
        type="file"
        multiple
        accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
        onChange={(event) => pick(event.target)}
        data-count={files.length}
      />
      <p className="text-xs text-muted-foreground">{t('filesHint')}</p>
    </div>
  );
}
