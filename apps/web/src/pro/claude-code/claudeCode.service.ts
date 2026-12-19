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

export interface ClaudeCodeEndpoint {
  url: string;
  tokenCreatedAt: string | null;
}

const ENDPOINT_KEY = [...KEY, 'endpoint'] as const;

export function useClaudeCodeEndpoint() {
  return useQuery({
    queryKey: ENDPOINT_KEY,
    queryFn: () => request<ClaudeCodeEndpoint>('/god/claude-code/endpoint'),
  });
}

export function useMakeEndpointToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request<{ token: string }>('/god/claude-code/endpoint/token', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ENDPOINT_KEY }),
  });
}

export function useRevokeEndpointToken() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>('/god/claude-code/endpoint/token', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ENDPOINT_KEY }),
  });
}
