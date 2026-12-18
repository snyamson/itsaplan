import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { DocumentSelection } from '../components/DocumentSelectionActions';
import { useDocumentCommentsQuery } from '../services/documents.service';
import { useDocumentApi } from './useDocumentApi';

// The comments of a page and the writes on them. Starting a thread renders its own
// error, since the usual cause is text that changed under the selection.
export function useDocumentComments(spaceKey: string, documentId: number, version: number) {
  const qc = useQueryClient();
  const api = useDocumentApi(spaceKey);
  const refresh = () => qc.invalidateQueries({ queryKey: api.commentsKey(documentId) });
  const query = useDocumentCommentsQuery(spaceKey, documentId);
  const start = useMutation({
    meta: { suppressErrorToast: true },
    mutationFn: (input: DocumentSelection & { body: string }) =>
      api.addComment(documentId, {
        ...input,
        quote: input.quote.slice(0, 2000),
        version: input.version ?? version,
      }),
    onSuccess: refresh,
  });
  const commentOnPage = useMutation({
    mutationFn: (body: string) => api.addComment(documentId, { body, version }),
    onSuccess: refresh,
  });
  const reply = useMutation({
    mutationFn: (input: { parentId: string; body: string }) =>
      api.addComment(documentId, { ...input, version }),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { body?: string; resolved?: boolean } }) =>
      api.updateComment(documentId, id, input),
    onSuccess: refresh,
  });
  return { query, start, commentOnPage, reply, update };
}
