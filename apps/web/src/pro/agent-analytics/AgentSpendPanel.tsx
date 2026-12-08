'use client';

import { useTranslations } from 'next-intl';
import BarList from '@/features/agent-analytics/components/BarList';
import Panel from '@/features/agent-analytics/components/Panel';
import { formatCost } from '@/features/agent-analytics/utils/format';
import type { SpendTotals } from './agent-breakdown.service';

// The bar is the tokens used and the figure beside it their cost.
export default function AgentSpendPanel({
  panel,
  rows,
}: {
  panel: 'byPerson' | 'byTrigger' | 'bySchedule' | 'byWorkflow';
  rows: (SpendTotals & { key: string; label: string })[];
}) {
  const t = useTranslations('agentAnalytics.preview');
  const tPro = useTranslations('pro.agentAnalytics');
  return (
    <Panel title={t(`${panel}.title`)} description={t(`${panel}.description`)}>
      <BarList
        empty={tPro('empty')}
        rows={rows.map((row) => ({
          key: row.key,
          label: `${row.label} · ${tPro('runs', { count: row.runs })}`,
          value: row.inputTokens + row.outputTokens,
          trailing: formatCost(row.cost),
        }))}
      />
    </Panel>
  );
}
