import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useMailSnoozed, useUnsnoozeMail } from '../services/mailExtras.service';

export default function MailSnoozed({ onOpen }: { onOpen: (threadId: string) => void }) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const snoozed = useMailSnoozed();
  const unsnooze = useUnsnoozeMail();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {snoozed.isError && <p className="text-sm text-destructive">{t('error')}</p>}
      {snoozed.data?.length === 0 && <p className="text-sm">{t('noSnoozed')}</p>}
      <ul className="space-y-2">
        {snoozed.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3">
            <button
              type="button"
              disabled={!item.threadId}
              className="min-w-0 flex-1 text-start text-sm"
              onClick={() => item.threadId && onOpen(item.threadId)}
            >
              <span dir="auto" className="block truncate font-medium">
                {item.subject || t('noSubject')}
              </span>
              <span className="block truncate text-muted-foreground">
                <bdi>{item.from}</bdi>
                {item.until &&
                  ` · ${t('snoozedUntilAt', {
                    time: format.dateTime(new Date(item.until), {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }),
                  })}`}
              </span>
            </button>
            <Button
              size="sm"
              variant="outline"
              disabled={unsnooze.isPending}
              onClick={() => unsnooze.mutate([item.id])}
            >
              {t('unsnooze')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
