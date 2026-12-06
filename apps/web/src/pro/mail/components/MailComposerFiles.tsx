import { useTranslations } from 'next-intl';
import { Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MailDraftFile } from '../services/mailCompose.service';

// The files on the message, each with a way to take it off again.
export default function MailComposerFiles({
  files,
  busy,
  onDetach,
}: {
  files: MailDraftFile[];
  busy: boolean;
  onDetach: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  if (!files.length) return null;
  return (
    <ul className="flex flex-wrap gap-2 border-t px-5 py-3">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex items-center gap-1 rounded-full border bg-muted/40 ps-3 text-sm"
        >
          <Paperclip aria-hidden className="size-3.5 text-muted-foreground" />
          <span dir="auto" className="max-w-56 truncate">
            {file.name}
          </span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-7 rounded-full"
            disabled={busy}
            aria-label={t('removeFile', { name: file.name })}
            onClick={() => onDetach(file.id)}
          >
            <X />
          </Button>
        </li>
      ))}
    </ul>
  );
}
