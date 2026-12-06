import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { ChevronDown, EllipsisVertical, Reply, Star } from 'lucide-react';
import type { MailMessage } from '../services/mail.service';
import { personLine, personName } from '../utils/mailPeople';
import type { ReplyKind } from '../utils/mailReply';
import MailMenu from './MailMenu';
import MailMenuItem from './MailMenuItem';
import MailToolbarButton from './MailToolbarButton';

// Who wrote it, to whom, and when, with what can be done about this one message.
export default function MailMessageHeader({
  message,
  onStar,
  onReply,
  onFold,
}: {
  message: MailMessage;
  onStar: () => void;
  onReply: (kind: ReplyKind) => void;
  onFold: () => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [details, setDetails] = useState(false);
  const when = new Date(message.receivedAt);
  const line = (label: string, people: MailMessage['to']) =>
    people.length > 0 && (
      <p className="text-xs text-muted-foreground">
        {label}: <bdi>{people.map(personLine).join(', ')}</bdi>
      </p>
    );
  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <button
          type="button"
          aria-expanded
          className="block max-w-full truncate text-start"
          onClick={onFold}
        >
          <span dir="auto" className="font-semibold">
            {personName(message.from)}
          </span>{' '}
          {message.from?.name && (
            <bdi className="text-xs text-muted-foreground">&lt;{message.from.email}&gt;</bdi>
          )}
        </button>
        {details ? (
          <div className="space-y-0.5 pt-0.5">
            {line(t('to'), message.to)}
            {line(t('cc'), message.cc)}
            {line(t('bcc'), message.bcc)}
          </div>
        ) : (
          <button
            type="button"
            aria-expanded={false}
            aria-label={t('details')}
            className="flex max-w-full items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setDetails(true)}
          >
            <span className="truncate">
              {t('to')} <bdi>{message.to.map(personName).join(', ')}</bdi>
            </span>
            <ChevronDown aria-hidden className="size-3 shrink-0" />
          </button>
        )}
      </div>
      <time className="shrink-0 pt-0.5 text-xs text-muted-foreground">
        {format.dateTime(when, { dateStyle: 'medium', timeStyle: 'short' })} (
        {format.relativeTime(when, new Date())})
      </time>
      <MailToolbarButton
        label={message.starred ? t('unstar') : t('star')}
        disabled={false}
        onClick={onStar}
      >
        <Star className={message.starred ? 'fill-current' : undefined} />
      </MailToolbarButton>
      <MailToolbarButton label={t('reply')} disabled={false} onClick={() => onReply('reply')}>
        <Reply className="rtl:-scale-x-100" />
      </MailToolbarButton>
      <MailMenu label={t('moreActions')} icon={<EllipsisVertical />} placement="down" align="end">
        {(close) => (
          <>
            <MailMenuItem onSelect={() => (close(), onReply('replyAll'))}>
              {t('replyAll')}
            </MailMenuItem>
            <MailMenuItem onSelect={() => (close(), onReply('forward'))}>
              {t('forward')}
            </MailMenuItem>
          </>
        )}
      </MailMenu>
    </div>
  );
}
