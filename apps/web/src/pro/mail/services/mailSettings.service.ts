'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { json } from './mail.service';

export interface MailSettings {
  mailbox: {
    id: string;
    address: string;
    displayName: string | null;
    signature: string | null;
    autoReply: {
      enabled: boolean;
      subject: string;
      body: string;
      html: string | null;
      // The first and last moment it answers, as ISO dates.
      start: string | null;
      end: string | null;
      contactsOnly: boolean;
    };
  };
  aliases: { id: string; address: string }[];
  aliasDomains: { id: string; hostname: string }[];
  preferences: {
    undoSendSeconds: number;
    spamProtection: boolean;
    trashDays: number | null;
    remoteContent: string;
    fullAddresses: boolean;
  };
  limits: { attachmentMaxMb: number };
}

export interface MailboxSummary {
  id: string;
  address: string;
  displayName: string | null;
  current: boolean;
}

export type MailboxPatch = Partial<{
  displayName: string;
  signature: string;
  autoReply: MailSettings['mailbox']['autoReply'];
}>;

export type PreferencesPatch = Partial<MailSettings['preferences']>;

export interface MailDomain {
  id: string;
  hostname: string;
  status: string;
  receiving: string;
  sending: string;
  missingRouting: string[];
  unchecked?: boolean;
  checks: { record: string; label: string; status: string; found: string[] }[];
}

const SETTINGS = ['mail', 'settings'];
const DOMAINS = ['mail', 'domains'];

export const useMailSettings = (enabled = true) =>
  useQuery({
    queryKey: SETTINGS,
    queryFn: () => request<MailSettings>('/mail/settings'),
    enabled,
    staleTime: 5 * 60_000,
  });

function useSettingsChange<Input>(run: (input: Input) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: SETTINGS }),
  });
}

export const useSaveMailbox = () =>
  useSettingsChange((patch: MailboxPatch) =>
    request('/mail/settings/mailbox', json('PATCH', patch)),
  );

export const useSavePreferences = () =>
  useSettingsChange((patch: PreferencesPatch) =>
    request('/mail/settings/preferences', json('PATCH', patch)),
  );

export const useAddAlias = () =>
  useSettingsChange((alias: { domainId: string; localPart: string }) =>
    request('/mail/settings/aliases', json('POST', alias)),
  );

export const useRemoveAlias = () =>
  useSettingsChange((id: string) =>
    request(`/mail/settings/aliases/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  );

export const useMailboxes = () =>
  useQuery({
    queryKey: ['mail', 'mailboxes'],
    queryFn: () => request<MailboxSummary[]>('/mail/mailboxes'),
  });

export function useCreateMailbox() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { localPart: string; domainId: string; displayName?: string }) =>
      request<{ id: string; address: string }>('/mail/mailboxes', json('POST', input)),
    onSettled: () => client.invalidateQueries({ queryKey: ['mail'] }),
  });
}

export const useMailDomains = () =>
  useQuery({
    queryKey: DOMAINS,
    queryFn: () => request<MailDomain[]>('/mail/domains'),
    staleTime: 0,
  });

export function useAddDomain() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (hostname: string) => request('/mail/domains', json('POST', { hostname })),
    onSettled: () => client.invalidateQueries({ queryKey: DOMAINS }),
  });
}

// The refusal that a record would replace the receiving service is shown at the record, not
// as a toast.
export function useSetupDomainRecord() {
  const client = useQueryClient();
  return useMutation({
    meta: { suppressErrorToast: true },
    mutationFn: (input: { domainId: string; record: string; replaceMx?: boolean }) =>
      request(`/mail/domains/${encodeURIComponent(input.domainId)}/setup`, {
        ...json('POST', { record: input.record, replaceMx: input.replaceMx }),
      }),
    onSettled: () => client.invalidateQueries({ queryKey: DOMAINS }),
  });
}
