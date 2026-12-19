import type { JSONContent } from '@tiptap/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { request, uploadFile } from '@/lib/api/core/client';

export type TemplateKind = 'page' | 'block';

export interface DocumentTemplate {
  id: number;
  kind: TemplateKind;
  name: string;
  createdAt: string;
}

export type TemplateContent = DocumentTemplate & { content: JSONContent };

const key = (workspaceId: number | undefined) => ['document-templates', workspaceId] as const;

export function useTemplatesQuery(workspaceId: number | undefined) {
  return useQuery({
    queryKey: key(workspaceId),
    queryFn: () =>
      request<{ items: DocumentTemplate[]; canChange: boolean }>(
        `/workspaces/${workspaceId}/document-templates`,
      ),
    enabled: workspaceId !== undefined,
  });
}

export const getTemplate = (id: number) => request<TemplateContent>(`/document-templates/${id}`);

export function useSaveTemplate(workspaceId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { kind: TemplateKind; name: string; content: unknown }) =>
      request<DocumentTemplate>(`/workspaces/${workspaceId}/document-templates`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useImportTemplate(workspaceId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, file }: { kind: TemplateKind; file: File }) =>
      uploadFile<DocumentTemplate>(
        `/workspaces/${workspaceId}/document-templates/import?kind=${kind}`,
        'POST',
        file,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useRenameTemplate(workspaceId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      request<DocumentTemplate>(`/document-templates/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}

export function useDeleteTemplate(workspaceId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => request<void>(`/document-templates/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(workspaceId) }),
  });
}
