import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, uploadFile } from '@/lib/api/core/client';
import { qk } from '@/services/queryKeys';

export interface CustomToolSummary {
  name: string;
  label: string;
  description: string;
}

export interface CustomToolPackage {
  id: number;
  name: string;
  tools: CustomToolSummary[];
  teamIds: number[];
  updatedAt: string;
}

export interface AvailableCustomTool {
  packageId: number;
  packageName: string;
  tool: CustomToolSummary;
  agentToolId: number | null;
}

const PACKAGES = ['custom-tool-packages'] as const;
const available = (teamId: number) => ['custom-tools-available', teamId] as const;

export function useCustomToolPackages() {
  return useQuery({
    queryKey: PACKAGES,
    queryFn: () => request<CustomToolPackage[]>('/god/custom-tools'),
  });
}

export function useUploadCustomTools() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => uploadFile<CustomToolPackage>('/god/custom-tools', 'POST', file),
    onSuccess: () => qc.invalidateQueries({ queryKey: PACKAGES }),
  });
}

export function useSetCustomToolTeams() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, teamIds }: { id: number; teamIds: number[] }) =>
      request<CustomToolPackage>(`/god/custom-tools/${id}/teams`, {
        method: 'PUT',
        body: JSON.stringify({ teamIds }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: PACKAGES }),
  });
}

export function useDeleteCustomTools() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => request<void>(`/god/custom-tools/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: PACKAGES }),
  });
}

export function useAvailableCustomTools(teamId: number) {
  return useQuery({
    queryKey: available(teamId),
    queryFn: () => request<AvailableCustomTool[]>(`/teams/${teamId}/custom-tools`),
  });
}

export function useEnableCustomTool(teamId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { packageId: number; tool: string }) =>
      request<{ agentToolId: number }>(`/teams/${teamId}/custom-tools`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: available(teamId) });
      void qc.invalidateQueries({ queryKey: qk.configuredTools(teamId) });
      void qc.invalidateQueries({ queryKey: qk.teams });
    },
  });
}
