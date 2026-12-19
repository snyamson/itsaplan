import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { pageQuery, type Page, type PageParams } from '@/lib/api/core/paging';
import { qk } from '@/services/queryKeys';
import type { RunStatus } from './workflows.service';

export type WorkflowScope = { workspaceId: number } | { projectIds: number[] };

export interface OverviewWorkflow {
  id: number;
  name: string;
  status: 'active' | 'paused';
  trigger: string;
  steps: number;
  nextRunAt: string | null;
  projectId: number;
  projectKey: string;
  projectName: string;
  lastRunStatus: RunStatus | null;
  lastRunAt: string | null;
  isFavorite: boolean;
}

export interface OverviewRun {
  id: number;
  status: RunStatus;
  trigger: string;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  startedByName: string | null;
  workflowId: number;
  workflowName: string;
  projectKey: string;
  projectName: string;
}

const filters = (scope: WorkflowScope) =>
  'workspaceId' in scope
    ? { workspaceId: String(scope.workspaceId) }
    : { projectIds: scope.projectIds.join(',') };
const hasProjects = (scope: WorkflowScope) =>
  !('projectIds' in scope) || scope.projectIds.length > 0;

export function useOverviewWorkflows(scope: WorkflowScope, paging: PageParams) {
  return useQuery({
    queryKey: ['workflows', 'overview', filters(scope), paging],
    queryFn: () =>
      request<Page<OverviewWorkflow>>(`/workflows${pageQuery(paging, filters(scope))}`),
    enabled: hasProjects(scope),
    placeholderData: keepPreviousData,
  });
}

export function useOverviewRuns(scope: WorkflowScope, paging: PageParams) {
  return useQuery({
    queryKey: ['workflow-runs', 'overview', filters(scope), paging],
    queryFn: () => request<Page<OverviewRun>>(`/workflow-runs${pageQuery(paging, filters(scope))}`),
    enabled: hasProjects(scope),
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      query.state.data?.items.some((run) => run.status === 'running') ? 3000 : false,
  });
}

export const setWorkflowFavorite = (projectKey: string, workflowId: number, isFavorite: boolean) =>
  request<void>(`/projects/${projectKey}/workflows/${workflowId}/favorite`, {
    method: 'PUT',
    body: JSON.stringify({ isFavorite }),
  });

export function useWorkflowFavorite(projectKey: string, workflowId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isFavorite: boolean) => setWorkflowFavorite(projectKey, workflowId, isFavorite),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workflows'] });
      void qc.invalidateQueries({ queryKey: qk.anyFavorites });
    },
  });
}
