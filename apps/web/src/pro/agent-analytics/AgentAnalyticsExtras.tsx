'use client';

import { useTranslations } from 'next-intl';
import { Skeleton } from '@/components/ui/skeleton';
import type { AgentAnalyticsScope } from '@/lib/api/endpoints/agentAnalytics';
import { useAgentBreakdownQuery } from './agent-breakdown.service';
import AgentRunTimePanel from './AgentRunTimePanel';
import AgentSpendPanel from './AgentSpendPanel';
import AgentToolsPanel from './AgentToolsPanel';

export default function AgentAnalyticsExtras({
  scope,
  days,
}: {
  scope: AgentAnalyticsScope;
  days: number;
}) {
  const t = useTranslations('pro.agentAnalytics');
  const tRuns = useTranslations('issue.agentRuns.triggers');
  const { data, isError } = useAgentBreakdownQuery(scope, days);
  if (!data) return isError ? null : <Skeleton className="h-64 w-full" />;

  const triggerLabel = (trigger: string) => {
    if (trigger === 'chat') return t('chat');
    const key = trigger as Parameters<typeof tRuns>[0];
    return tRuns.has(key) ? tRuns(key) : trigger;
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <AgentSpendPanel
        panel="byPerson"
        rows={data.people.map((row) => ({
          ...row,
          key: row.userId,
          label: row.name || t('deleted'),
        }))}
      />
      <AgentSpendPanel
        panel="byTrigger"
        rows={data.triggers.map((row) => ({
          ...row,
          key: row.trigger,
          label: triggerLabel(row.trigger),
        }))}
      />
      <AgentSpendPanel
        panel="bySchedule"
        rows={data.schedules.map((row) => ({
          ...row,
          key: String(row.scheduleId),
          label: row.name || t('deleted'),
        }))}
      />
      <AgentSpendPanel
        panel="byWorkflow"
        rows={data.workflows.map((row) => ({
          ...row,
          key: String(row.workflowId),
          label: row.name || t('deleted'),
        }))}
      />
      <AgentToolsPanel tools={data.tools} />
      <AgentRunTimePanel data={data} />
    </div>
  );
}
