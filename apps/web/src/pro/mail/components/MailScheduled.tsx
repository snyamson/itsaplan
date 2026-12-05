import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useActOnScheduled, useMailScheduled } from '../services/mailCompose.service';

export default function MailScheduled() {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const scheduled = useMailScheduled();
  const act = useActOnScheduled();
  return (
    <div className="flex-1 overflow-y-auto p-4">
      {scheduled.isError && <p className="text-sm text-destructive">{t('error')}</p>}
      {scheduled.data?.length === 0 && <p className="text-sm">{t('noScheduled')}</p>}
      <ul className="space-y-2">
        {scheduled.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3">
            <div className="min-w-0 flex-1 text-sm">
              <p dir="auto" className="truncate font-medium">
                {item.subject || t('noSubject')}
              </p>
              <p className="truncate text-muted-foreground">
                <bdi>{item.to}</bdi>
                {item.scheduledAt &&
                  ` · ${format.dateTime(new Date(item.scheduledAt), { dateStyle: 'medium', timeStyle: 'short' })}`}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={act.isPending}
              onClick={() => act.mutate({ id: item.id, action: 'send-now' })}
            >
              {t('sendNow')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={act.isPending}
              onClick={() => act.mutate({ id: item.id, action: 'cancel' })}
            >
              {t('cancelSend')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
