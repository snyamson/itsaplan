import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request } from '@/lib/api/core/client';
import { pageQuery, type Page, type PageParams } from '@/lib/api/core/paging';

export type FieldType = 'text' | 'long' | 'choice' | 'checkbox';

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
}

export interface FormInput {
  name: string;
  intro: string;
  fields: FormField[];
  active: boolean;
}

export interface PublicForm extends FormInput {
  id: number;
  slug: string;
}

export type RequestTab = 'waiting' | 'snoozed' | 'in_progress' | 'decided';

export interface FormRequest {
  id: number;
  status: 'waiting' | 'in_progress' | 'accepted' | 'merged' | 'declined';
  name: string;
  email: string;
  subject: string;
  snoozedUntil: string | null;
  createdAt: string;
}

export interface Answer {
  label: string;
  type: FieldType;
  value: string;
}

export interface RequestMessage {
  id: number;
  fromSender: boolean;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface RequestDetail extends FormRequest {
  form: string | null;
  issueNumber: number | null;
  message: string;
  answers: Answer[];
  messages: RequestMessage[];
  files: { id: number; filename: string; sizeBytes: number }[];
}

export type Decision =
  | { action: 'accept' }
  | { action: 'decline' }
  | { action: 'start' }
  | { action: 'merge'; issueId: number }
  | { action: 'snooze'; until: string | null };

const formsKey = (projectKey: string) => ['forms', projectKey] as const;
const requestsKey = (projectKey: string) => ['form-requests', projectKey] as const;
export const requestPath = (projectKey: string, id: number) =>
  `/projects/${projectKey}/form-requests/${id}`;

export function useFormsQuery(projectKey: string) {
  return useQuery({
    queryKey: formsKey(projectKey),
    queryFn: () => request<{ open: boolean; forms: PublicForm[] }>(`/projects/${projectKey}/forms`),
  });
}

export function useSaveForm(projectKey: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: FormInput }) =>
      request<PublicForm>(`/projects/${projectKey}/forms${id ? `/${id}` : ''}`, {
        method: id ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: formsKey(projectKey) }),
  });
}

export function useDeleteForm(projectKey: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      request<void>(`/projects/${projectKey}/forms/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: formsKey(projectKey) }),
  });
}

export function useRequestsQuery(projectKey: string, tab: RequestTab, paging: PageParams) {
  return useQuery({
    queryKey: [...requestsKey(projectKey), tab, paging],
    queryFn: () =>
      request<Page<FormRequest>>(
        `/projects/${projectKey}/form-requests?${pageQuery(paging, { tab })}`,
      ),
    placeholderData: keepPreviousData,
    // Requests arrive from outside, with no event to say so.
    refetchOnMount: 'always',
    refetchInterval: 30_000,
  });
}

export function useRequestQuery(projectKey: string, id: number) {
  return useQuery({
    queryKey: [...requestsKey(projectKey), 'one', id],
    queryFn: () => request<RequestDetail>(requestPath(projectKey, id)),
  });
}

export function useReply(projectKey: string, id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      request<{ emailed: boolean }>(`${requestPath(projectKey, id)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: requestsKey(projectKey) }),
  });
}

export function useDecide(projectKey: string, id: number) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...body }: Decision) =>
      request<FormRequest>(`${requestPath(projectKey, id)}/${action}`, {
        method: 'POST',
        ...(Object.keys(body).length ? { body: JSON.stringify(body) } : {}),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: requestsKey(projectKey) }),
  });
}
