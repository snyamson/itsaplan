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
        size="sm"
        variant="ghost"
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
    </>
  );
}
