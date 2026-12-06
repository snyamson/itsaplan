import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useMailInline } from '../hooks/useMailInline';
import type { MailMessage } from '../services/mail.service';
import { hasRemoteContent, mailDocument } from '../utils/mailDocument';
import MailAttachments from './MailAttachments';
import MailFrame from './MailFrame';

// What the message says. Plain text is part of the page; formatted mail is a stranger's
// page, so it stays in a sealed frame, with pictures from outside held back until asked for.
export default function MailMessageBody({ message }: { message: MailMessage }) {
  const t = useTranslations('pro.mail');
  const [showRemote, setShowRemote] = useState(false);
  const inline = useMailInline(message);
  const { html } = message;
  const page = useMemo(
    () => (html ? mailDocument(html, { showRemote, inline }) : ''),
    [html, showRemote, inline],
  );
  return (
    <div className="space-y-3">
      {html && !showRemote && hasRemoteContent(html) && (
        <div className="flex items-center gap-2 text-xs">
          <span>{t('picturesHidden')}</span>
          <Button size="sm" variant="outline" onClick={() => setShowRemote(true)}>
            {t('showPictures')}
          </Button>
        </div>
      )}
      {html ? (
        <MailFrame title={message.subject || t('noSubject')} document={page} />
      ) : (
        <div dir="auto" className="text-[15px] leading-7 break-words whitespace-pre-wrap">
          {message.text}
        </div>
      )}
      <MailAttachments files={message.attachments} />
    </div>
  );
}
