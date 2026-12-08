import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';

export type BudgetScope = 'workspace' | 'team' | 'project' | 'person';
export type BudgetPeriod = 'day' | 'week' | 'month';

export interface Budget {
  id: number;
  scope: BudgetScope;
  period: BudgetPeriod;
  teamId: number | null;
  projectId: number | null;
  name: string | null;
  limit: number;
  spent: number;
  over: number;
  state: 'ok' | 'near' | 'spent';
  resetsAt: string;
}

export interface Budgets {
  spentThisMonth: number;
  forecast: number;
  unpricedCalls: number;
  emailReady: boolean;
  budgets: Budget[];
  teams: { id: number; name: string }[];
  projects: { id: number; name: string }[];
}

export interface NewBudget {
  scope: BudgetScope;
  period: BudgetPeriod;
  limit: number;
  teamId?: number;
  projectId?: number;
}

const key = (workspaceId: number) => ['workspace-budgets', workspaceId] as const;
const base = (workspaceId: number) => `/workspaces/${workspaceId}/budgets`;

export function useBudgetsQuery(workspaceId: number) {
  return useQuery({
    queryKey: key(workspaceId),
    queryFn: () => request<Budgets>(base(workspaceId)),
  });
}

function useBudgetMutation<T>(workspaceId: number, mutationFn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export const useCreateBudget = (workspaceId: number) =>
  useBudgetMutation(workspaceId, (budget: NewBudget) =>
    request(base(workspaceId), { method: 'POST', body: JSON.stringify(budget) }),
  );

export const useUpdateBudget = (workspaceId: number) =>
  useBudgetMutation(workspaceId, ({ id, limit }: { id: number; limit: number }) =>
    request(`${base(workspaceId)}/${id}`, { method: 'PATCH', body: JSON.stringify({ limit }) }),
  );

export const useDeleteBudget = (workspaceId: number) =>
  useBudgetMutation(workspaceId, (id: number) =>
    request(`${base(workspaceId)}/${id}`, { method: 'DELETE' }),
  );
