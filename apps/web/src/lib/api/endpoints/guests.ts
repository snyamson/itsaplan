import { request } from '@/lib/api/core/client';
import type {
  DocumentChanges,
  DocumentComment,
  DocumentSaveResult,
  DocumentSession,
} from '@/lib/api/endpoints/documents';

// What people with a page's public link may do: read it, also comment, or also edit.
export type LinkLevel = 'view' | 'comment' | 'edit';

export interface LinkAccess {
  access: LinkLevel;
  // Whether the instance lets people with a link do more than read.
  guestsAllowed: boolean;
}

export const getLinkAccess = (documentId: number) =>
  request<LinkAccess>(`/documents/${documentId}/share/access`);

export const setLinkAccess = (documentId: number, access: LinkLevel) =>
  request<LinkAccess>(`/documents/${documentId}/share/access`, {
    method: 'PUT',
    body: JSON.stringify({ access }),
  });

// The reads and writes of someone with the link, who has no session. The key their browser
// holds tells their comments from others'.
export const getGuestLevel = (token: string) =>
  request<{ access: LinkLevel }>(`/share/document/${token}/access`);

const page = (token: string, documentId: number) =>
  `/share/document/${token}/documents/${documentId}`;
const as = (key: string) => ({ 'x-guest-key': key });

// The change marker of a page, which moves when its level, text or comments do.
export const getGuestRev = (token: string, documentId: number) =>
  request<{ rev: string }>(`${page(token, documentId)}/rev`).then((result) => result.rev);

export const listGuestComments = (token: string, documentId: number, key: string) =>
  request<DocumentComment[]>(`${page(token, documentId)}/comments`, { headers: as(key) });

export const addGuestComment = (
  token: string,
  documentId: number,
  key: string,
  input: {
    body: string;
    parentId?: string;
    quote?: string;
    from?: number;
    to?: number;
    version: number;
    guestName: string;
  },
) =>
  request<{ id: string }>(`${page(token, documentId)}/comments`, {
    method: 'POST',
    headers: as(key),
    body: JSON.stringify(input),
  });

export const updateGuestComment = (
  token: string,
  documentId: number,
  key: string,
  commentId: string,
  input: { body?: string; resolved?: boolean },
) =>
  request<{ ok: boolean }>(`${page(token, documentId)}/comments/${commentId}`, {
    method: 'PATCH',
    headers: as(key),
    body: JSON.stringify(input),
  });

export const openGuestSession = (token: string, documentId: number) =>
  request<DocumentSession>(`${page(token, documentId)}/session`, { method: 'POST' });

export const getGuestChanges = (
  token: string,
  documentId: number,
  epoch: string,
  version: number,
) =>
  request<DocumentChanges>(
    `${page(token, documentId)}/steps?epoch=${encodeURIComponent(epoch)}&version=${version}`,
  );

export const saveGuestChanges = (
  token: string,
  documentId: number,
  input: {
    epoch: string;
    version: number;
    clientId: string;
    steps: Record<string, unknown>[];
    content: string;
  },
) =>
  request<DocumentSaveResult>(`${page(token, documentId)}/steps`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
