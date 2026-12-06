import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { snoozeTimes } from '../utils/mailSnoozeTimes';

// Quick choices, or a time of your own that has to be in the future.
export default function MailSnooze({
  disabled,
  onSnooze,
}: {
  disabled: boolean;
  onSnooze: (until: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const [picking, setPicking] = useState(false);
  const [value, setValue] = useState('');
  const when = value ? new Date(value) : null;
  const future = !!when && when.getTime() > Date.now();

  return (
    <div className="flex flex-wrap items-center gap-1">
      <select
        name="snooze"
        aria-label={t('snooze')}
        value=""
        disabled={disabled}
        onChange={(event) => {
          const choice = event.target.value;
          if (choice === 'pick') return setPicking(true);
          const times = snoozeTimes(new Date());
          if (choice in times) onSnooze(times[choice as keyof typeof times].toISOString());
        }}
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        <option value="" disabled>
          {t('snooze')}
        </option>
        <option value="later">{t('snoozeLater')}</option>
        <option value="tomorrow">{t('snoozeTomorrow')}</option>
        <option value="week">{t('snoozeWeek')}</option>
        <option value="pick">{t('snoozePick')}</option>
      </select>
      {picking && (
        <>
          <Input
            type="datetime-local"
            className="w-auto"
            aria-label={t('snoozePick')}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button
            size="sm"
            disabled={disabled || !future}
            onClick={() => onSnooze(when!.toISOString())}
          >
            {t('snooze')}
          </Button>
        </>
      )}
    </div>
  );
}
