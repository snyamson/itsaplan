import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { json } from './mail.service';

export interface MailSignature {
  id: string;
  name: string;
  html: string;
}

export interface MailSignatureList {
  signatures: MailSignature[];
  newId: string | null;
  replyId: string | null;
}

const KEY = ['mail', 'signatures'];

export const useSignatures = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => request<MailSignatureList>('/mail/signatures'),
    staleTime: 5 * 60_000,
  });

function useSignatureChange<Input, Result = unknown>(run: (input: Input) => Promise<Result>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

const path = (id: string) => `/mail/signatures/${encodeURIComponent(id)}`;

export const useAddSignature = () =>
  useSignatureChange((input: { name: string; html: string }) =>
    request<{ id: string }>('/mail/signatures', json('POST', input)),
  );

export const useSaveSignature = () =>
  useSignatureChange((input: { id: string; name: string; html: string }) =>
    request(path(input.id), json('PATCH', { name: input.name, html: input.html })),
  );

export const useRemoveSignature = () =>
  useSignatureChange((id: string) => request(path(id), { method: 'DELETE' }));

export const useSignatureDefaults = () =>
  useSignatureChange((input: { newId: string | null; replyId: string | null }) =>
    request('/mail/signature-defaults', json('PATCH', input)),
  );
