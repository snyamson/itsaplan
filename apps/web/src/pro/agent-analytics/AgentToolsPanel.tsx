'use client';

import { useTranslations } from 'next-intl';
import BarList from '@/features/agent-analytics/components/BarList';
import Panel from '@/features/agent-analytics/components/Panel';
import { formatCount } from '@/features/agent-analytics/utils/format';
import type { AgentBreakdown } from './agent-breakdown.service';

export default function AgentToolsPanel({ tools }: { tools: AgentBreakdown['tools'] }) {
  const t = useTranslations('agentAnalytics.preview.tools');
  const tPro = useTranslations('pro.agentAnalytics');
  return (
    <Panel title={t('title')} description={t('description')}>
      <BarList
        empty={tPro('empty')}
        rows={tools.map((tool) => ({
          key: tool.name,
          label: tool.errors
            ? `${tool.name} · ${tPro('failed', { count: tool.errors })}`
            : tool.name,
          value: tool.calls,
          trailing: formatCount(tool.calls),
        }))}
      />
    </Panel>
  );
}
