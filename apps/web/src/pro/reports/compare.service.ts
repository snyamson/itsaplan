import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';

export interface ComparedProject {
  projectId: number;
  ref: string;
  key: string;
  name: string;
  teamId: number;
  team: string;
  open: number;
  inProgress: number;
  overdue: number;
  created: number;
  closed: number;
}

export interface WorkspaceComparison {
  days: number;
  projects: ComparedProject[];
  sources: { source: string | null; issues: number }[];
}

// `source` is a source key, or 'none' for the issues made here.
export function useComparisonQuery(workspaceId: number, days: number, source: string | null) {
  const query = new URLSearchParams({ days: String(days), ...(source ? { source } : {}) });
  return useQuery({
    queryKey: ['workspace-comparison', workspaceId, days, source],
    queryFn: () =>
      request<WorkspaceComparison>(`/workspaces/${workspaceId}/reports/compare?${query}`),
    placeholderData: keepPreviousData,
  });
}
