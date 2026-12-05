import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// A local date and time, said back before it is used.
export default function MailSchedule({
  disabled,
  onSchedule,
}: {
  disabled: boolean;
  onSchedule: (at: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const at = value ? new Date(value) : null;
  const future = !!at && at.getTime() > Date.now();

  if (!open) {
    return (
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        {t('sendLater')}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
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
