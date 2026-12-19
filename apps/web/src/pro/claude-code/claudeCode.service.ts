import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';

export interface ClaudeCodeStatus {
  connected: boolean;
  email: string | null;
  expiresAt: string | null;
  signingIn: boolean;
}

const KEY = ['claude-code'] as const;

export function useClaudeCodeStatus() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => request<ClaudeCodeStatus>('/god/claude-code'),
  });
}

// Asks while a sign-in waits for its code: the CLI can finish it on its own, and the server
// then drops the waiting sign-in. The answer is read from memory, so asking often is cheap.
export function useClaudeCodeSignInWatch(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, 'watch'],
    queryFn: () => request<{ signingIn: boolean }>('/god/claude-code/login'),
    enabled,
    refetchInterval: 2000,
    gcTime: 0,
  });
}

export function useStartClaudeCodeLogin() {
  return useMutation({
    mutationFn: () => request<{ url: string }>('/god/claude-code/login', { method: 'POST' }),
  });
}

export function useSubmitClaudeCodeCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      request<ClaudeCodeStatus>('/god/claude-code/login/code', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    onSuccess: (status) => qc.setQueryData(KEY, status),
  });
}

export function useCancelClaudeCodeLogin() {
  return useMutation({
    mutationFn: () => request<void>('/god/claude-code/login', { method: 'DELETE' }),
  });
}

export function useDisconnectClaudeCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>('/god/claude-code', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export type TokenExpiry = '1m' | '3m' | '6m' | '1y' | 'never';

export interface EndpointToken {
  id: string;
  name: string;
  createdAt: string;
  expiresAt: string | null;
}

const ENDPOINT_KEY = [...KEY, 'endpoint'] as const;

export function useClaudeCodeEndpoint() {
  return useQuery({
    queryKey: ENDPOINT_KEY,
    queryFn: () => request<{ url: string; tokens: EndpointToken[] }>('/god/claude-code/endpoint'),
  });
}

export function useMakeEndpointToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; expiresIn: TokenExpiry }) =>
      request<{ id: string; token: string }>('/god/claude-code/endpoint/tokens', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ENDPOINT_KEY }),
  });
}

export function useRevokeEndpointToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      request<void>(`/god/claude-code/endpoint/tokens/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ENDPOINT_KEY }),
  });
}
