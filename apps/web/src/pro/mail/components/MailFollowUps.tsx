import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useMailFollowUps, useUpdateFollowUp } from '../services/mailExtras.service';

export default function MailFollowUps() {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const followUps = useMailFollowUps();
  const update = useUpdateFollowUp();

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      <p className="text-sm text-muted-foreground">{t('followUpHint')}</p>
      {followUps.isError && <p className="text-sm text-destructive">{t('error')}</p>}
      {followUps.data?.length === 0 && <p className="text-sm">{t('noFollowUps')}</p>}
      <ul className="space-y-2">
        {followUps.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-md border p-3">
            <div className="min-w-0 flex-1 text-sm">
              <p dir="auto" className="truncate font-medium">
                {item.subject || t('noSubject')}
              </p>
              <p className="truncate text-muted-foreground">
                <bdi>{item.to}</bdi> ·{' '}
                {t('sentOn', {
                  time: format.dateTime(new Date(item.sentAt), { dateStyle: 'medium' }),
                })}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={update.isPending}
              onClick={() => update.mutate({ id: item.id, action: 'snooze', days: 3 })}
            >
              {t('remindAgain')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={update.isPending}
              onClick={() => update.mutate({ id: item.id, action: 'dismiss' })}
            >
              {t('dismiss')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
