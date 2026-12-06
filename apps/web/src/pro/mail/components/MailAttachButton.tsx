import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function MailAttachButton({
  busy,
  onAttach,
}: {
  busy: boolean;
  onAttach: (files: File[]) => void;
}) {
  const t = useTranslations('pro.mail');
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        title={t('attach')}
        aria-label={t('attach')}
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        <Paperclip aria-hidden />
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
    </>
  );
}
