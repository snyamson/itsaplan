import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// A time of your own to bring the conversation back, which has to be in the future.
export default function MailSnoozeForm({
  disabled,
  onSnooze,
  onCancel,
}: {
  disabled: boolean;
  onSnooze: (until: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('pro.mail');
  const [value, setValue] = useState('');
  const when = value ? new Date(value) : null;
  const future = !!when && when.getTime() > Date.now();
  return (
    <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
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
      <Button size="sm" variant="ghost" onClick={onCancel}>
        {t('cancel')}
      </Button>
    </div>
  );
}
