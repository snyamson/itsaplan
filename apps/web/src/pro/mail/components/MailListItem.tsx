import { useFormatter, useTranslations } from 'next-intl';
import { Paperclip, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MailSummary } from '../services/mail.service';

export default function MailListItem({
  message,
  selected,
  onOpen,
}: {
  message: MailSummary;
  selected: boolean;
  onOpen: (message: MailSummary) => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  return (
    <li>
      <button
        type="button"
        aria-current={selected}
        onClick={() => onOpen(message)}
        className={cn(
          'block w-full px-3 py-2 text-start text-sm hover:bg-muted',
          selected && 'bg-muted',
        )}
      >
        <span className="flex items-center gap-2">
          {message.unread && (
            <span className="size-2 shrink-0 rounded-full bg-primary">
              <span className="sr-only">{t('unread')}</span>
            </span>
          )}
          <span dir="auto" className={cn('truncate', message.unread && 'font-semibold')}>
            {message.from?.name || message.from?.email}
          </span>
          {message.starred && <Star aria-hidden className="size-3 shrink-0 fill-current" />}
          {message.hasAttachment && <Paperclip aria-hidden className="size-3 shrink-0" />}
          <time className="ms-auto shrink-0 text-xs text-muted-foreground">
            {format.dateTime(new Date(message.receivedAt), { month: 'short', day: 'numeric' })}
          </time>
        </span>
        <span dir="auto" className={cn('block truncate', message.unread && 'font-medium')}>
          {message.subject || t('noSubject')}
        </span>
        <span dir="auto" className="block truncate text-xs text-muted-foreground">
          {message.preview}
        </span>
      </button>
    </li>
  );
}
