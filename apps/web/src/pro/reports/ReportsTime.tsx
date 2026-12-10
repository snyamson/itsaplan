'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatDays } from '@/utils/cycleReport';
import { formatDuration } from '@/utils/dates';
import BarList from './BarList';
import ReportBlock from './ReportBlock';
import StatTile from './StatTile';
import { useTimeReport } from './reports.service';

const WINDOWS = [7, 30, 90];
const MINUTE_MS = 60_000;

export default function ReportsTime({ projectKey }: { projectKey: string }) {
  const t = useTranslations('pro.reports');
  const [days, setDays] = useState(30);
  const { data, isError } = useTimeReport(projectKey, days);
  return (
    <div className="space-y-8">
      <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
        <SelectTrigger className="w-44" aria-label={t('window')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {WINDOWS.map((option) => (
            <SelectItem key={option} value={String(option)}>
              {t('lastDays', { days: option })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!data ? (
        isError ? (
          <p className="text-sm text-muted-foreground">{t('loadFailed')}</p>
        ) : (
          <ListSkeleton rows={3} rowClassName="h-16" />
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label={t('completed')} value={data.completed} />
            <StatTile
              label={t('cycleTime')}
              value={data.cycleTimeDays == null ? '–' : formatDays(data.cycleTimeDays)}
            />
          </div>
          <ReportBlock title={t('columns')}>
            {data.columns.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t(data.completed === 0 ? 'noneCompleted' : 'noneStarted')}
              </p>
            ) : (
              <BarList
                bars={data.columns.map((column) => ({
                  key: String(column.columnId),
                  label: column.name,
                  value: column.days,
                  text: formatDays(column.days),
                }))}
              />
            )}
          </ReportBlock>
          <ReportBlock title={t('logged')}>
            {data.logged.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noneLogged')}</p>
            ) : (
              <BarList
                bars={data.logged.map((person) => ({
                  key: person.userId,
                  label: person.name,
                  value: person.minutes,
                  text: formatDuration(person.minutes * MINUTE_MS),
                }))}
              />
            )}
          </ReportBlock>
        </>
      )}
    </div>
  );
}
