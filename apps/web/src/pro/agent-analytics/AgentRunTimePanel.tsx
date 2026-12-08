'use client';

import { useTranslations } from 'next-intl';
import BarList from '@/features/agent-analytics/components/BarList';
import Panel from '@/features/agent-analytics/components/Panel';
import { bucketLabel } from '@/features/agent-analytics/utils/format';
import type { AgentBreakdown } from './agent-breakdown.service';

const seconds = (ms: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: 'second',
    unitDisplay: 'narrow',
    maximumFractionDigits: 1,
  }).format(ms / 1000);

// The bar is the median and the figure beside it the 95th percentile.
export default function AgentRunTimePanel({ data }: { data: AgentBreakdown }) {
  const t = useTranslations('agentAnalytics.preview.latency');
  const tPro = useTranslations('pro.agentAnalytics');
  return (
    <Panel title={t('title')} description={t('description')}>
      <BarList
        empty={tPro('empty')}
        rows={data.latency.map((row) => ({
          key: row.day,
          label: `${bucketLabel(data, row.day)} · ${seconds(row.medianMs)}`,
          value: row.medianMs,
          trailing: `p95 ${seconds(row.p95Ms)}`,
        }))}
      />
    </Panel>
  );
}
