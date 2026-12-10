'use client';

import { useTranslations } from 'next-intl';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { formatShortDate } from '@/utils/dates';
import BarList from './BarList';
import ReportBlock from './ReportBlock';
import StatTile from './StatTile';
import { useBreakdownReport, useStatsQuery, useWeeklyReport } from './reports.service';

const STATS = ['open', 'inProgress', 'backlog', 'overdue', 'unassigned', 'closedLast7d'] as const;
const WEEKS = 8;

export default function ReportsOverview({ projectKey }: { projectKey: string }) {
  const t = useTranslations('pro.reports');
  const stats = useStatsQuery(projectKey);
  const status = useBreakdownReport(projectKey, 'status');
  const weekly = useWeeklyReport(projectKey, WEEKS);
  if (!stats.data || !status.data || !weekly.data) {
    return stats.isError || status.isError || weekly.isError ? (
      <p className="text-sm text-muted-foreground">{t('loadFailed')}</p>
    ) : (
      <ListSkeleton rows={3} rowClassName="h-16" />
    );
  }
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {STATS.map((key) => (
          <StatTile key={key} label={t(key)} value={stats.data[key]} />
        ))}
      </div>
      <ReportBlock title={t('byStatus')}>
        <BarList
          bars={status.data.map((item) => ({
            key: item.key,
            label: item.label,
            value: item.count,
            color: item.color,
          }))}
        />
      </ReportBlock>
      <ReportBlock title={t('weekly')}>
        <BarList
          bars={weekly.data.map((week) => ({
            key: week.week,
            label: formatShortDate(week.week),
            value: week.closed,
            text: t('weeklyRow', { created: week.created, closed: week.closed }),
          }))}
        />
      </ReportBlock>
    </div>
  );
}
