import { useMemo } from 'react';
import {
  addDocumentComment,
  getDocument,
  getDocumentChanges,
  listDocumentComments,
  openDocumentSession,
  saveDocumentChanges,
  updateDocumentComment,
  type DocumentChanges,
  type DocumentComment,
  type DocumentSaveResult,
  type DocumentSession,
  type ProjectDocument,
} from '@/lib/api/endpoints/documents';
import {
  addGuestComment,
  getGuestChanges,
  listGuestComments,
  openGuestSession,
  saveGuestChanges,
  updateGuestComment,
} from '@/lib/api/endpoints/guests';
import { qk } from '@/services/queryKeys';
import { useDocumentGuest } from '../context/documentGuestContext';

type CommentInput = {
  body: string;
  parentId?: string;
  quote?: string;
  from?: number;
  to?: number;
  version: number;
};
type SaveInput = {
  epoch: string;
  version: number;
  clientId: string;
  steps: Record<string, unknown>[];
  content: string;
};

export interface DocumentApi {
  documentKey: (documentId: number) => readonly unknown[];
  commentsKey: (documentId: number) => readonly unknown[];
  openSession: (documentId: number) => Promise<DocumentSession>;
  changes: (documentId: number, epoch: string, version: number) => Promise<DocumentChanges>;
  save: (documentId: number, input: SaveInput) => Promise<DocumentSaveResult>;
  // Reads the page again. Left out where the page is not kept as a project document.
  reload?: (documentId: number) => Promise<ProjectDocument>;
  listComments: (documentId: number) => Promise<DocumentComment[]>;
  addComment: (documentId: number, input: CommentInput) => Promise<{ id: string }>;
  updateComment: (
    documentId: number,
    commentId: string,
    input: { body?: string; resolved?: boolean },
  ) => Promise<{ ok: boolean }>;
  // A page opened through a link has no session for the revision engine: the link's own
  // change marker (DocumentGuestProvider) tells the editor when to ask for changes.
  polls: boolean;
}

// The calls that read and write a page and its comments: the project's, or the link's where
// the page is opened through one.
export function useDocumentApi(projectKey: string): DocumentApi {
  const guest = useDocumentGuest();
  const token = guest?.token;
  const key = guest?.key;
  const askName = guest?.askName;
  return useMemo<DocumentApi>(() => {
    if (token && key && askName) {
      return {
        documentKey: (id) => ['share', 'document', token, 'page', id],
        commentsKey: (id) => ['share', 'document', token, 'comments', id],
        openSession: (id) => openGuestSession(token, id),
        changes: (id, epoch, version) => getGuestChanges(token, id, epoch, version),
        save: (id, input) => saveGuestChanges(token, id, input),
        listComments: (id) => listGuestComments(token, id, key),
        addComment: async (id, input) =>
          addGuestComment(token, id, key, { ...input, guestName: await askName() }),
        updateComment: (id, commentId, input) =>
          updateGuestComment(token, id, key, commentId, input),
        polls: true,
      };
    }
    return {
      documentKey: (id) => qk.document(projectKey, id),
      commentsKey: (id) => qk.documentComments(projectKey, id),
      openSession: (id) => openDocumentSession(projectKey, id),
      changes: (id, epoch, version) => getDocumentChanges(projectKey, id, epoch, version),
      save: (id, input) => saveDocumentChanges(projectKey, id, input),
      reload: (id) => getDocument(projectKey, id),
      listComments: (id) => listDocumentComments(projectKey, id),
      addComment: (id, input) => addDocumentComment(projectKey, id, input),
      updateComment: (id, commentId, input) =>
        updateDocumentComment(projectKey, id, commentId, input),
      polls: false,
    };
  }, [projectKey, token, key, askName]);
}
