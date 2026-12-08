'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, uploadFile } from '@/lib/api/core/client';
import type { InstanceBrandDto } from './toBrand';

const KEY = ['brand'];

export function useBrandQuery() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => request<InstanceBrandDto>('/brand'),
    staleTime: 5 * 60_000,
  });
}

function useBrandMutation<T>(mutationFn: (value: T) => Promise<InstanceBrandDto>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (brand) => queryClient.setQueryData(KEY, brand),
  });
}

export const useSetBrandName = () =>
  useBrandMutation((name: string) =>
    request<InstanceBrandDto>('/god/brand', { method: 'PUT', body: JSON.stringify({ name }) }),
  );

export const useUploadBrandLogo = () =>
  useBrandMutation((file: File) => uploadFile<InstanceBrandDto>('/god/brand/logo', 'POST', file));

export const useRemoveBrandLogo = () =>
  useBrandMutation(() => request<InstanceBrandDto>('/god/brand/logo', { method: 'DELETE' }));
