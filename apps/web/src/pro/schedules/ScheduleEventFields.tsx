'use client';

import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';

export default function ScheduleEventFields({
  delayMin,
  onDelayChange,
  perDay,
  onPerDayChange,
}: {
  delayMin: string;
  onDelayChange: (value: string) => void;
  perDay: number | undefined;
  onPerDayChange: (value: number | undefined) => void;
}) {
  const t = useTranslations('settings.schedules');
  const pro = useTranslations('pro.schedules');
  return (
    <div className="space-y-1.5">
      <div className="grid gap-4 sm:grid-cols-2">
        <SettingsScheduleField htmlFor="schedule-delay" label={t('delay')}>
          <div className="flex items-center gap-2">
            <Input
              id="schedule-delay"
              type="number"
              min="0"
              max="1440"
              value={delayMin}
              onChange={(event) => onDelayChange(event.target.value)}
            />
            <span className="text-xs text-muted-foreground">{t('minutes')}</span>
          </div>
        </SettingsScheduleField>
        <SettingsScheduleField htmlFor="schedule-per-day" label={pro('perDay')}>
          <Input
            id="schedule-per-day"
            type="number"
            min="1"
            max="500"
            placeholder="20"
            value={perDay ?? ''}
            onChange={(event) =>
              onPerDayChange(event.target.value ? Number(event.target.value) : undefined)
            }
          />
        </SettingsScheduleField>
      </div>
      <p className="text-xs text-muted-foreground">{pro('perDayHint')}</p>
    </div>
  );
}
