import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Ellipsis } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { mailDocument } from '../utils/mailDocument';
import MailFrame from './MailFrame';

// The message being answered, folded away until asked for.
export default function MailQuotedOriginal({ html }: { html: string }) {
  const t = useTranslations('pro.mail');
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2 px-5 pb-4">
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(!open)}>
        <Ellipsis aria-hidden />
        {open ? t('hideQuoted') : t('showQuoted')}
      </Button>
      {open && (
        <MailFrame
          title={t('message')}
          className="h-72"
          document={mailDocument(html, { showRemote: false, inline: {} })}
        />
      )}
    </div>
  );
}
