import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MailDraftFile } from '../services/mailCompose.service';

export default function MailComposerFiles({
  files,
  busy,
  onAttach,
  onDetach,
}: {
  files: MailDraftFile[];
  busy: boolean;
  onAttach: (files: File[]) => void;
  onDetach: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        <Paperclip aria-hidden />
        {t('attach')}
      </Button>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const added = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (added.length) onAttach(added);
        }}
      />
      {files.map((file) => (
        <span key={file.id} className="flex items-center gap-1 rounded-md border px-2 text-sm">
          <span dir="auto" className="max-w-48 truncate">
            {file.name}
          </span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            disabled={busy}
            aria-label={t('removeFile', { name: file.name })}
            onClick={() => onDetach(file.id)}
          >
            <X />
          </Button>
        </span>
      ))}
    </div>
  );
}
