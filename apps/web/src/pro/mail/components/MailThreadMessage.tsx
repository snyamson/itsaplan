import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MailMessage } from '../services/mail.service';
import { personName } from '../utils/mailPeople';
import MailAvatar from './MailAvatar';
import MailMessageBody from './MailMessageBody';
import MailMessageHeader from './MailMessageHeader';

// One message of a conversation. An earlier one folds to a line; open, it says who wrote it
// and shows what they wrote.
export default function MailThreadMessage({
  message,
  initiallyOpen,
  onEditDraft,
}: {
  message: MailMessage;
  initiallyOpen: boolean;
  onEditDraft: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [open, setOpen] = useState(initiallyOpen);

  if (!open) {
    return (
      <button
        type="button"
        aria-expanded={false}
        className="flex w-full items-center gap-3 rounded-lg border bg-card px-4 py-3 text-start hover:bg-muted/50"
        onClick={() => setOpen(true)}
      >
        <MailAvatar person={message.from} />
        <span dir="auto" className="w-40 shrink-0 truncate text-sm font-semibold">
          {personName(message.from)}
        </span>
        {message.draft && <span className="text-sm text-destructive">{t('draft')}</span>}
        <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {message.preview}
        </span>
        <time className="shrink-0 text-xs text-muted-foreground">
          {format.dateTime(new Date(message.receivedAt), { dateStyle: 'medium' })}
        </time>
      </button>
    );
  }
  return (
    <article
      className={cn(
        'space-y-4 rounded-lg border bg-card p-4',
        message.draft && 'border-destructive/40',
      )}
    >
      <button
        type="button"
        aria-expanded
        className="block w-full text-start"
        onClick={() => setOpen(false)}
      >
        <MailMessageHeader message={message} />
      </button>
      {message.draft && <p className="text-sm font-medium text-destructive">{t('draft')}</p>}
      <MailMessageBody message={message} />
      {message.draft && (
        <Button size="sm" onClick={() => onEditDraft(message.id)}>
          {t('edit')}
        </Button>
      )}
    </article>
  );
}
