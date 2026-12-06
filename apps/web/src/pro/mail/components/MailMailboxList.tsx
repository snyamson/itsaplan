import { useTranslations } from 'next-intl';
import type { MailboxSummary } from '../services/mailSettings.service';

export default function MailMailboxList({ mailboxes }: { mailboxes: MailboxSummary[] }) {
  const t = useTranslations('pro.mail');
  return (
    <ul className="divide-y rounded-lg border">
      {mailboxes.map((mailbox) => (
        <li key={mailbox.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p dir="ltr" className="truncate text-sm font-medium">
              {mailbox.address}
            </p>
            {mailbox.displayName && (
              <p dir="auto" className="truncate text-xs text-muted-foreground">
                {mailbox.displayName}
              </p>
            )}
          </div>
          {mailbox.current && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              {t('inUse')}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
