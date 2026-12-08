import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, uploadFile } from '@/lib/api/core/client';

export interface PortalSettings {
  enabled: boolean;
  name: string;
  address: string | null;
  link: string;
  logoLight: boolean;
  logoDark: boolean;
}

export type Theme = 'light' | 'dark';

const key = (workspaceId: number) => ['workspace-portal', workspaceId] as const;
const path = (workspaceId: number) => `/workspaces/${workspaceId}/portal`;

export function usePortalSettingsQuery(workspaceId: number) {
  return useQuery({
    queryKey: key(workspaceId),
    queryFn: () => request<PortalSettings>(path(workspaceId)),
  });
}

export function useSavePortal(workspaceId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: Pick<PortalSettings, 'enabled' | 'name' | 'address'>) =>
      request<PortalSettings>(path(workspaceId), { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (saved) => client.setQueryData(key(workspaceId), saved),
  });
}

// No file removes the theme's logo.
export function useSetLogo(workspaceId: number, theme: Theme) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File | null) => {
      const url = `${path(workspaceId)}/logo/${theme}`;
      return file
        ? uploadFile<PortalSettings>(url, 'POST', file)
        : request<PortalSettings>(url, { method: 'DELETE' });
    },
    onSuccess: (saved) => client.setQueryData(key(workspaceId), saved),
  });
}
