import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// A local date and time of your own, said back before it is used.
export default function MailScheduleForm({
  disabled,
  onSchedule,
  onCancel,
}: {
  disabled: boolean;
  onSchedule: (at: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [value, setValue] = useState('');
  const at = value ? new Date(value) : null;
  const future = !!at && at.getTime() > Date.now();

  return (
    <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
      <Input
        type="datetime-local"
        className="w-auto"
        aria-label={t('sendAt')}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <Button
        type="button"
        disabled={disabled || !future}
        onClick={() => onSchedule(at!.toISOString())}
      >
        {t('sendLater')}
      </Button>
      <Button type="button" variant="ghost" onClick={onCancel}>
        {t('cancel')}
      </Button>
      <p className="text-xs text-muted-foreground">
        {at && future
          ? t('willSend', {
              time: format.dateTime(at, { dateStyle: 'medium', timeStyle: 'short' }),
            })
          : at
            ? t('pickFuture')
            : ''}
      </p>
    </div>
  );
}
