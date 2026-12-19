import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { pageQuery, type Page, type PageParams } from '@/lib/api/core/paging';

export interface WorkflowStep {
  agentId: number;
  task: string;
  backTo?: number;
}

export interface WorkflowInput {
  name: string;
  steps: WorkflowStep[];
  status: 'active' | 'paused';
  trigger: string;
  cron?: string;
  options?: Record<string, unknown>;
}

export interface Workflow {
  id: number;
  name: string;
  steps: WorkflowStep[];
  status: 'active' | 'paused';
  trigger: string;
  cron: string | null;
  options: Record<string, unknown>;
  // Set on the list: whether the person keeps it among their favorites.
  isFavorite?: boolean;
  // Sent once, by the write that made the address.
  webhookUrl?: string;
}

export type RunStatus = 'running' | 'success' | 'failed' | 'canceled' | 'sent_back';

export interface WorkflowRun {
  id: number;
  status: RunStatus;
  trigger: string;
  error: string | null;
  startedByName: string | null;
  createdAt: string;
}

export interface WorkflowRunStep {
  id: number;
  stepIndex: number;
  agentName: string | null;
  status: RunStatus;
  got: string;
  output: string | null;
  tokens: number;
}

const base = (projectKey: string) => `/projects/${projectKey}/workflows`;
const listKey = (projectKey: string) => ['workflows', projectKey] as const;
const runsKey = (projectKey: string) => ['workflow-runs', projectKey] as const;
const POLL_MS = 3000;

export function useWorkflowsQuery(projectKey: string) {
  return useQuery({
    queryKey: listKey(projectKey),
    queryFn: () => request<Workflow[]>(base(projectKey)),
  });
}

export function useWorkflowRunsQuery(projectKey: string, workflowId: number, params: PageParams) {
  return useQuery({
    queryKey: [...runsKey(projectKey), 'list', workflowId, params],
    queryFn: () =>
      request<Page<WorkflowRun>>(`${base(projectKey)}/${workflowId}/runs${pageQuery(params)}`),
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      query.state.data?.items.some((run) => run.status === 'running') ? POLL_MS : false,
  });
}

export function useWorkflowRunQuery(projectKey: string, runId: number) {
  return useQuery({
    queryKey: [...runsKey(projectKey), 'one', runId],
    queryFn: () =>
      request<WorkflowRun & { steps: WorkflowRunStep[] }>(
        `/projects/${projectKey}/workflow-runs/${runId}`,
      ),
    refetchInterval: (query) => (query.state.data?.status === 'running' ? POLL_MS : false),
  });
}

// Creates the workflow when `id` is absent.
export function useSaveWorkflow(projectKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: WorkflowInput }) =>
      request<Workflow>(id == null ? base(projectKey) : `${base(projectKey)}/${id}`, {
        method: id == null ? 'POST' : 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: listKey(projectKey) }),
  });
}

export function useDeleteWorkflow(projectKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => request<void>(`${base(projectKey)}/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: listKey(projectKey) }),
  });
}

export function useRenewWebhook(projectKey: string) {
  return useMutation({
    mutationFn: (id: number) =>
      request<Workflow>(`${base(projectKey)}/${id}/webhook`, { method: 'POST' }),
  });
}

export function useRunWorkflow(projectKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: string }) =>
      request<{ runId: number }>(`${base(projectKey)}/${id}/runs`, {
        method: 'POST',
        body: JSON.stringify(input.trim() ? { input } : {}),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: runsKey(projectKey) }),
  });
}

export function useCancelWorkflowRun(projectKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (runId: number) =>
      request<void>(`/projects/${projectKey}/workflow-runs/${runId}/cancel`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: runsKey(projectKey) }),
  });
}
