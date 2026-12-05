'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { json } from './mail.service';

export interface MailRuleInput {
  field: 'sender' | 'subject' | 'body';
  operator: 'contains' | 'exact';
  value: string;
  action: 'move' | 'forward' | 'spam' | 'trash';
  folder?: string;
  forwardTo?: string;
  keepCopy?: boolean;
  priority: number;
}

export interface MailRule extends Omit<MailRuleInput, 'action' | 'folder' | 'forwardTo'> {
  id: string;
  // A rule made in the old mail app may also reject.
  action: MailRuleInput['action'] | 'reject';
  folder: string | null;
  forwardTo: string | null;
  keepCopy: boolean;
}

const KEY = ['mail', 'rules'];

export const useMailRules = () =>
  useQuery({ queryKey: KEY, queryFn: () => request<MailRule[]>('/mail/rules') });

export function useSaveMailRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: MailRuleInput }) =>
      id
        ? request(`/mail/rules/${id}`, json('PATCH', input))
        : request('/mail/rules', json('POST', input)),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoveMailRule() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request(`/mail/rules/${id}`, { method: 'DELETE' }),
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
}
