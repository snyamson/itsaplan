'use client';

import { useTranslations } from 'next-intl';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import BarList from './BarList';
import ReportBlock from './ReportBlock';
import { useBreakdownReport } from './reports.service';

export default function ReportsWorkload({ projectKey }: { projectKey: string }) {
  const t = useTranslations('pro.reports');
  const { data, isError } = useBreakdownReport(projectKey, 'assignee');
  if (!data) {
    return isError ? (
      <p className="text-sm text-muted-foreground">{t('loadFailed')}</p>
    ) : (
      <ListSkeleton rows={3} rowClassName="h-8" />
    );
  }
  return (
    <ReportBlock title={t('byAssignee')}>
      <BarList
        bars={data.map((item) => ({
          key: item.key,
          label: item.label,
          value: item.count,
          color: item.color,
        }))}
      />
    </ReportBlock>
  );
}
