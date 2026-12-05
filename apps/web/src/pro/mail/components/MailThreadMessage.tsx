import { useMemo, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Forward, Reply, ReplyAll } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMailInline } from '../hooks/useMailInline';
import type { MailMessage } from '../services/mail.service';
import { hasRemoteContent, mailDocument, textDocument } from '../utils/mailDocument';
import { formatAddress, type ReplyKind } from '../utils/mailReply';
import MailAttachments from './MailAttachments';
import MailFrame from './MailFrame';

export default function MailThreadMessage({
  message,
  initiallyOpen,
  onReply,
  onEditDraft,
}: {
  message: MailMessage;
  initiallyOpen: boolean;
  onReply: (message: MailMessage, kind: ReplyKind) => void;
  onEditDraft: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [open, setOpen] = useState(initiallyOpen);
  const [showRemote, setShowRemote] = useState(false);
  const inline = useMailInline(message);
  const { html, text } = message;
  const page = useMemo(
    () => (html ? mailDocument(html, { showRemote, inline }) : textDocument(text ?? '')),
    [html, text, showRemote, inline],
  );
  const people = (label: string, list: MailMessage['to']) =>
    list.length > 0 && (
      <p className="truncate">
        {label}: <bdi>{list.map(formatAddress).join(', ')}</bdi>
      </p>
    );

  return (
    <article className="space-y-2 rounded-md border p-3">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center gap-2 text-start text-sm"
        onClick={() => setOpen(!open)}
      >
        <span dir="auto" className="truncate font-medium">
          {message.from?.name || message.from?.email}
        </span>
        {message.draft && <span className="text-destructive">{t('draft')}</span>}
        <time className="ms-auto shrink-0 text-xs text-muted-foreground">
          {format.dateTime(new Date(message.receivedAt), {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}
        </time>
      </button>
      {open && (
        <>
          <div className="text-xs text-muted-foreground">
            {people(t('from'), message.from ? [message.from] : [])}
            {people(t('to'), message.to)}
            {people(t('cc'), message.cc)}
            {people(t('bcc'), message.bcc)}
          </div>
          {html && !showRemote && hasRemoteContent(html) && (
            <div className="flex items-center gap-2 text-xs">
              <span>{t('picturesHidden')}</span>
              <Button size="sm" variant="outline" onClick={() => setShowRemote(true)}>
                {t('showPictures')}
              </Button>
            </div>
          )}
          <MailFrame title={message.subject || t('noSubject')} document={page} />
          <MailAttachments files={message.attachments} />
          {message.draft ? (
            <Button size="sm" onClick={() => onEditDraft(message.id)}>
              {t('edit')}
            </Button>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onReply(message, 'reply')}>
                <Reply aria-hidden />
                {t('reply')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onReply(message, 'replyAll')}>
                <ReplyAll aria-hidden />
                {t('replyAll')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onReply(message, 'forward')}>
                <Forward aria-hidden />
                {t('forward')}
              </Button>
            </div>
          )}
        </>
      )}
    </article>
  );
}
