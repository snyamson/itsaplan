import { useQuery } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { getBreakdown, getThroughput, type AnalyticsStats } from '@/lib/api/endpoints/analytics';
import type { BreakdownBy } from '@/utils/dashboardWidgets';
import { qk } from '@/services/queryKeys';

export interface TimeReport {
  days: number;
  completed: number;
  cycleTimeDays: number | null;
  columns: { columnId: number; name: string; days: number }[];
  logged: { userId: string; name: string; minutes: number }[];
}

export const useStatsQuery = (projectKey: string) =>
  useQuery({
    queryKey: qk.analytics({ projectKey }, 'stats'),
    queryFn: () => request<AnalyticsStats>(`/projects/${projectKey}/analytics/stats`),
  });

export const useBreakdownReport = (projectKey: string, by: BreakdownBy) =>
  useQuery({
    queryKey: qk.analytics({ projectKey }, 'breakdown', { by, cycleId: null }),
    queryFn: () => getBreakdown({ projectKey }, by),
  });

export const useWeeklyReport = (projectKey: string, weeks: number) =>
  useQuery({
    queryKey: qk.analytics({ projectKey }, 'throughput', { weeks }),
    queryFn: () => getThroughput({ projectKey }, weeks),
  });

export const useTimeReport = (projectKey: string, days: number) =>
  useQuery({
    queryKey: qk.analytics({ projectKey }, 'time-report', { days }),
    queryFn: () => request<TimeReport>(`/projects/${projectKey}/reports/time?days=${days}`),
  });
