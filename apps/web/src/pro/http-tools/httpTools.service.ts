import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { qk } from '@/services/queryKeys';

export const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export const PARAM_TYPES = ['string', 'number', 'boolean'] as const;
export const PARAM_PLACES = ['query', 'path', 'body'] as const;

export interface HttpParam {
  name: string;
  type: (typeof PARAM_TYPES)[number];
  in: (typeof PARAM_PLACES)[number];
  required: boolean;
  description?: string;
}

export interface HttpToolInput {
  credentialId: number;
  title: string;
  description: string;
  method: (typeof METHODS)[number];
  path: string;
  params: HttpParam[];
}

export type HttpTool = HttpToolInput & { id: number };

const base = (teamId: number) => `/teams/${teamId}/http-tools`;
const key = (teamId: number, id: number) => ['http-tool', teamId, id] as const;

export function useHttpToolQuery(teamId: number, id: number | null) {
  return useQuery({
    queryKey: key(teamId, id ?? 0),
    queryFn: () => request<HttpTool>(`${base(teamId)}/${id}`),
    enabled: id != null,
  });
}

// Creates the tool when `id` is null.
export function useSaveHttpTool(teamId: number, id: number | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: HttpToolInput) =>
      request<HttpTool>(id == null ? base(teamId) : `${base(teamId)}/${id}`, {
        method: id == null ? 'POST' : 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: (saved) => {
      qc.setQueryData(key(teamId, saved.id), saved);
      void qc.invalidateQueries({ queryKey: qk.configuredTools(teamId) });
      // The team list carries how many tools the team holds.
      void qc.invalidateQueries({ queryKey: qk.teams });
    },
  });
}
