'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AgentAnalyticsScope, AgentUsage } from '@/lib/api/endpoints/agentAnalytics';
import { request } from '@/lib/api/core/client';

export type SpendTotals = AgentUsage & { runs: number; errors: number };

export interface AgentBreakdown {
  from: string;
  to: string;
  people: (SpendTotals & { userId: string; name: string })[];
  triggers: (SpendTotals & { trigger: string })[];
  schedules: (SpendTotals & { scheduleId: number; name: string })[];
  workflows: (SpendTotals & { workflowId: number; name: string })[];
  tools: { name: string; calls: number; errors: number }[];
  latency: { day: string; runs: number; medianMs: number; p95Ms: number }[];
}

function breakdownPath(scope: AgentAnalyticsScope, days: number): string {
  const query = new URLSearchParams({ days: String(days) });
  if ('workspaceId' in scope) {
    return `/workspaces/${scope.workspaceId}/agent-analytics/breakdown?${query}`;
  }
  if (scope.projectIds.length > 0) query.set('projectIds', scope.projectIds.join(','));
  return `/teams/${scope.teamId}/agent-analytics/breakdown?${query}`;
}

export function useAgentBreakdownQuery(scope: AgentAnalyticsScope, days: number) {
  const path = breakdownPath(scope, days);
  return useQuery({
    queryKey: ['agent-breakdown', path],
    queryFn: () => request<AgentBreakdown>(path),
    placeholderData: keepPreviousData,
  });
}
