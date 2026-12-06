'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { json } from './mail.service';

export interface MailSnoozedItem {
  id: string;
  threadId: string | null;
  from: string;
  subject: string;
  preview: string;
  until: string | null;
}

export interface MailFollowUp {
  id: string;
  messageId: string;
  subject: string;
  to: string;
  sentAt: string;
  dueAt: string;
}

export interface MailTemplate {
  id: string;
  title: string;
  text: string;
}

// Mail changes outside the app's own counters, like the rest of mail.
const REFRESH_MS = 60_000;

export const useMailSnoozed = () =>
  useQuery({
    queryKey: ['mail', 'snoozed'],
    queryFn: () => request<MailSnoozedItem[]>('/mail/snoozed'),
    refetchInterval: REFRESH_MS,
  });

export const useMailFollowUps = () =>
  useQuery({
    queryKey: ['mail', 'follow-ups'],
    queryFn: () => request<MailFollowUp[]>('/mail/follow-ups'),
    refetchInterval: REFRESH_MS,
  });

export const useMailTemplates = () =>
  useQuery({
    queryKey: ['mail', 'templates'],
    queryFn: () => request<MailTemplate[]>('/mail/templates'),
    staleTime: 5 * 60_000,
  });

function useExtrasChange<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: ['mail'] }),
  });
}

export const useSnoozeMail = () =>
  useExtrasChange((input: { ids: string[]; until: string }) =>
    request<{ done: string[]; failed: string[] }>('/mail/snooze', json('POST', input)),
  );

export const useUnsnoozeMail = () =>
  useExtrasChange((ids: string[]) =>
    request<{ done: string[]; failed: string[] }>('/mail/unsnooze', json('POST', { ids })),
  );

export const useUpdateFollowUp = () =>
  useExtrasChange((input: { id: string; action: 'dismiss' | 'snooze'; days?: number }) =>
    request(
      `/mail/follow-ups/${encodeURIComponent(input.id)}`,
      json('POST', { action: input.action, days: input.days }),
    ),
  );

export const useCreateTemplate = () =>
  useExtrasChange((template: { title: string; text: string }) =>
    request('/mail/templates', json('POST', template)),
  );

export const useDeleteTemplate = () =>
  useExtrasChange((id: string) =>
    request(`/mail/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  );
