import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Ellipsis } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMailInline } from '../hooks/useMailInline';
import type { MailMessage } from '../services/mail.service';
import { hasRemoteContent, mailDocument } from '../utils/mailDocument';
import { splitQuotedHtml, splitQuotedText } from '../utils/mailQuote';
import MailAttachments from './MailAttachments';
import MailFrame from './MailFrame';

// What the message says. Plain text is part of the page; formatted mail is a stranger's
// page, so it stays in a sealed frame, with pictures from outside held back until asked for.
// What a reply quotes is folded away behind a button.
export default function MailMessageBody({ message }: { message: MailMessage }) {
  const t = useTranslations('pro.mail');
  const [showRemote, setShowRemote] = useState(false);
  const [showQuote, setShowQuote] = useState(false);
  const inline = useMailInline(message);
  const { html, text } = message;
  const parts = useMemo(
    () => (html ? splitQuotedHtml(html) : splitQuotedText(text ?? '')),
    [html, text],
  );
  const document = (source: string) => mailDocument(source, { showRemote, inline });
  const title = message.subject || t('noSubject');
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
        <MailFrame title={title} document={document(parts.main)} />
      ) : (
        <div dir="auto" className="text-[15px] leading-7 break-words whitespace-pre-wrap">
          {parts.main}
        </div>
      )}
      {parts.quoted && (
        <>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-6 rounded-full px-2"
            aria-expanded={showQuote}
            aria-label={showQuote ? t('hideQuoted') : t('showQuoted')}
            title={showQuote ? t('hideQuoted') : t('showQuoted')}
            onClick={() => setShowQuote(!showQuote)}
          >
            <Ellipsis aria-hidden />
          </Button>
          {showQuote &&
            (html ? (
              <MailFrame title={title} document={document(parts.quoted)} className="h-[40vh]" />
            ) : (
              <div
                dir="auto"
                className="border-s-2 ps-3 text-sm break-words whitespace-pre-wrap text-muted-foreground"
              >
                {parts.quoted}
              </div>
            ))}
        </>
      )}
      <MailAttachments files={message.attachments} />
    </div>
  );
}
