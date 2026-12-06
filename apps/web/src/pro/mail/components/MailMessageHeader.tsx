import { useFormatter, useTranslations } from 'next-intl';
import { personLine, personName } from '../utils/mailPeople';
import type { MailMessage } from '../services/mail.service';
import MailAvatar from './MailAvatar';

// Who wrote it, to whom, and when.
export default function MailMessageHeader({ message }: { message: MailMessage }) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const line = (label: string, people: MailMessage['to']) =>
    people.length > 0 && (
      <p className="truncate text-xs text-muted-foreground">
        {label}: <bdi>{people.map(personLine).join(', ')}</bdi>
      </p>
    );
  return (
    <div className="flex items-start gap-3">
      <MailAvatar person={message.from} />
      <div className="min-w-0 flex-1">
        <p className="truncate">
          <span dir="auto" className="font-semibold">
            {personName(message.from)}
          </span>{' '}
          {message.from?.name && (
            <bdi className="text-xs text-muted-foreground">&lt;{message.from.email}&gt;</bdi>
          )}
        </p>
        {line(t('to'), message.to)}
        {line(t('cc'), message.cc)}
        {line(t('bcc'), message.bcc)}
      </div>
      <time className="shrink-0 text-xs text-muted-foreground">
        {format.dateTime(new Date(message.receivedAt), { dateStyle: 'medium', timeStyle: 'short' })}
      </time>
    </div>
  );
}
