import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_URL, apiFailure, request } from '@/lib/api/core/client';
import type { Answer, FormField, RequestMessage } from './forms.service';

export interface Heading {
  name: string;
  address: string;
  logoLight: boolean;
  logoDark: boolean;
}

export interface OpenForm {
  name: string;
  intro: string;
  fields: FormField[];
  portal: Heading;
}

export interface Thread {
  subject: string;
  status: 'waiting' | 'accepted' | 'merged' | 'declined';
  message: string;
  answers: Answer[];
  messages: RequestMessage[];
  portal: Heading;
}

const id = (value: string) => encodeURIComponent(value);

export function useOpenFormQuery(slug: string) {
  return useQuery({
    queryKey: ['public-form', slug],
    queryFn: () => request<OpenForm>(`/public/forms/${id(slug)}`),
    retry: false,
  });
}

export function useSendRequest(slug: string) {
  return useMutation({
    mutationFn: async (data: FormData) => {
      // Not request(), which sends JSON: the browser names the multipart boundary.
      const res = await fetch(`${API_URL}/public/forms/${id(slug)}`, {
        method: 'POST',
        body: data,
      });
      if (!res.ok) throw await apiFailure(res);
      return (await res.json()) as { token: string };
    },
  });
}

export function useThreadQuery(token: string) {
  return useQuery({
    queryKey: ['public-request', token],
    queryFn: () => request<Thread>(`/public/requests/${id(token)}`),
    retry: false,
  });
}

export function useWriteOnThread(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      request<Thread>(`/public/requests/${id(token)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: (thread) => client.setQueryData(['public-request', token], thread),
  });
}

export function usePortalQuery(address: string) {
  return useQuery({
    queryKey: ['public-portal', address],
    queryFn: () =>
      request<
        Omit<Heading, 'address'> & { forms: { slug: string; name: string; intro: string }[] }
      >(`/public/portals/${id(address)}`),
    retry: false,
  });
}
