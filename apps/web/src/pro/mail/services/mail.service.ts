'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { API_URL, apiFailure, request } from '@/lib/api/core/client';
import type { ReplySource } from '../utils/mailReply';

export interface MailStatus {
  configured: boolean;
  linked: { email: string } | null;
  reachable: boolean;
}

export interface MailFolder {
  id: string;
  name: string;
  role: string | null;
  unread: number;
  total: number;
}

export interface MailSummary {
  id: string;
  threadId: string;
  from: { name: string | null; email: string } | null;
  to: { name: string | null; email: string }[];
  subject: string;
  preview: string;
  receivedAt: string;
  unread: boolean;
  starred: boolean;
  hasAttachment: boolean;
}

export interface MailFile {
  blobId: string;
  name: string;
  type: string;
  size: number;
  inlineCid: string | null;
}

export interface MailMessage extends MailSummary, ReplySource {
  bcc: { name: string | null; email: string }[];
  folder: string | null;
  draft: boolean;
  attachments: MailFile[];
}

export type MailAction =
  | 'read'
  | 'unread'
  | 'star'
  | 'unstar'
  | 'archive'
  | 'trash'
  | 'junk'
  | 'inbox'
  | 'move'
  | 'delete';

// Mail arrives at the mail service, which the app's revision counters know nothing of,
// so an open screen asks again every minute.
const REFRESH_MS = 60_000;

export const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

export function useMailStatus(enabled = true) {
  return useQuery({
    queryKey: ['mail', 'status'],
    queryFn: () => request<MailStatus>('/mail/status'),
    enabled,
  });
}

export function useMailFolders(enabled: boolean) {
  return useQuery({
    queryKey: ['mail', 'folders'],
    queryFn: () =>
      request<{ address: string; name: string; folders: MailFolder[] }>('/mail/folders'),
    enabled,
    refetchInterval: REFRESH_MS,
  });
}

export function useMailMessages(folder: string | null, search: string) {
  return useInfiniteQuery({
    queryKey: ['mail', 'messages', folder, search],
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams();
      if (search) query.set('q', search);
      else if (folder) query.set('folder', folder);
      if (pageParam) query.set('cursor', pageParam);
      return request<{ items: MailSummary[]; nextCursor: string | null }>(
        `/mail/messages?${query}`,
      );
    },
    initialPageParam: '',
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: !!folder,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
  });
}

export function useMailThread(threadId: string | null) {
  return useQuery({
    queryKey: ['mail', 'thread', threadId],
    queryFn: () =>
      request<{ messages: MailMessage[] }>(`/mail/threads/${encodeURIComponent(threadId!)}`),
    enabled: !!threadId,
  });
}

function useMailChange<Input, Output>(run: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => client.invalidateQueries({ queryKey: ['mail'] }),
  });
}

export const useLinkMail = () =>
  useMailChange((email: string) => request('/mail/link', json('POST', { email })));

export const useMailAction = () =>
  useMailChange((input: { ids: string[]; action: MailAction; folder?: string }) =>
    request<{ done: string[]; failed: string[] }>('/mail/messages/actions', json('POST', input)),
  );

export const useCreateMailFolder = () =>
  useMailChange((name: string) => request('/mail/folders', json('POST', { name })));

// A file is read here and handed to the browser from memory, so the address of the file
// is never opened as a page.
export async function fetchMailFile(file: Pick<MailFile, 'blobId' | 'name'>): Promise<Blob> {
  const query = new URLSearchParams({ name: file.name });
  const response = await fetch(
    `${API_URL}/mail/attachments/${encodeURIComponent(file.blobId)}?${query}`,
    { credentials: 'include' },
  );
  if (!response.ok) throw await apiFailure(response);
  return response.blob();
}
