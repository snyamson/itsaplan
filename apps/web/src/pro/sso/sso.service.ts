import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';

export type SsoType = 'saml' | 'oidc';

export interface SsoSettings {
  configured: boolean;
  type: SsoType | null;
  domain: string | null;
  verified: boolean;
  proof: { host: string; value: string } | null;
  saml: { entityId: string; signInUrl: string; certificate: string } | null;
  oidc: { issuer: string; clientId: string; hasSecret: boolean } | null;
  acsUrl: string;
  spEntityId: string;
  redirectUri: string;
}

export interface SsoInput {
  type: SsoType;
  domain: string;
  saml?: { entityId: string; signInUrl: string; certificate: string };
  oidc?: { issuer: string; clientId: string; clientSecret: string };
}

const key = (workspaceId: number) => ['workspace-sso', workspaceId] as const;
const path = (workspaceId: number) => `/workspaces/${workspaceId}/sso`;

export function useSsoQuery(workspaceId: number) {
  return useQuery({
    queryKey: key(workspaceId),
    queryFn: () => request<SsoSettings>(path(workspaceId)),
  });
}

export function useSaveSso(workspaceId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SsoInput) =>
      request<SsoSettings>(path(workspaceId), { method: 'PUT', body: JSON.stringify(input) }),
    onSuccess: (saved) => client.setQueryData(key(workspaceId), saved),
  });
}

export function useVerifySso(workspaceId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<SsoSettings>(`${path(workspaceId)}/verify`, { method: 'POST' }),
    onSuccess: (saved) => client.setQueryData(key(workspaceId), saved),
  });
}

export function useRemoveSso(workspaceId: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>(path(workspaceId), { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}
