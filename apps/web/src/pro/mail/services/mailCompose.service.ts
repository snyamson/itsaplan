'use client';

import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { request, uploadFile } from '@/lib/api/core/client';
import type { MailDraftStore } from '../utils/mailDraftSaver';
import { composeHtml, splitDraft } from '../utils/mailReply';
import { json } from './mail.service';

export interface MailDraftFile {
  id: string;
  name: string;
  type: string;
  size: number;
}

export interface MailDraftSeed {
  draftId?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  text: string;
  quoted: string;
  // The formatting of a draft written elsewhere, sent as it is while the text is unchanged.
  kept?: string;
  inReplyTo?: string;
  references?: string[];
  threadId?: string;
  forwardOf?: string;
  attachments: MailDraftFile[];
}

export type MailDraftFields = Pick<MailDraftSeed, 'to' | 'cc' | 'bcc' | 'subject' | 'text'>;

const draftPath = (id: string) => `/mail/drafts/${encodeURIComponent(id)}`;

// Every save sends every field. What ties the draft to a conversation is set once, when
// it is created.
export function mailDraftStore(
  seed: MailDraftSeed,
  onFiles: (files: MailDraftFile[]) => void,
): MailDraftStore<MailDraftFields> {
  const body = ({ to, cc, bcc, subject, text }: MailDraftFields) => ({
    to,
    cc,
    bcc,
    subject,
    text,
    html: seed.kept && text === seed.text ? seed.kept : composeHtml(text, seed.quoted),
  });
  return {
    create: async (fields) => {
      const { inReplyTo, references, threadId, forwardOf } = seed;
      const created = await request<{ id: string; attachments: MailDraftFile[] }>(
        '/mail/drafts',
        json('POST', { ...body(fields), inReplyTo, references, threadId, forwardOf }),
      );
      if (created.attachments.length) onFiles(created.attachments);
      return created.id;
    },
    update: (id, fields) => request(draftPath(id), json('PATCH', body(fields))),
    remove: (id) => request(draftPath(id), { method: 'DELETE' }),
  };
}

export async function openMailDraft(id: string): Promise<MailDraftSeed> {
  const draft = await request<{
    to: string;
    cc: string;
    bcc: string;
    subject: string;
    html: string;
    text: string;
    attachments: MailDraftFile[];
  }>(draftPath(id));
  const { to, cc, bcc, subject, text, html, attachments } = draft;
  const { quoted } = splitDraft(html);
  return {
    draftId: id,
    to,
    cc,
    bcc,
    subject,
    text,
    quoted,
    ...(!quoted && html && html !== composeHtml(text, '') ? { kept: html } : {}),
    attachments,
  };
}

const draftFiles = async (id: string) =>
  (await request<{ attachments: MailDraftFile[] }>(draftPath(id))).attachments;

export async function attachMailFile(draftId: string, file: File) {
  await uploadFile(`${draftPath(draftId)}/attachments`, 'POST', file);
  return draftFiles(draftId);
}

export async function detachMailFile(draftId: string, fileId: string) {
  await request(`${draftPath(draftId)}/attachments/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
  return draftFiles(draftId);
}

export const sendMailDraft = (draftId: string, scheduledAt?: string, followUpDays?: number) =>
  request<{ id: string; scheduled: boolean; undoMs?: number }>(
    '/mail/send',
    json('POST', { draftId, scheduledAt, followUpDays }),
  );

// Takes a message back from the engine, which returns it to Drafts.
export const cancelMailSend = (messageId: string) =>
  request(`/mail/scheduled/${encodeURIComponent(messageId)}/cancel`, { method: 'POST' });

export interface MailScheduledItem {
  id: string;
  to: string;
  subject: string;
  scheduledAt: string | null;
}

export const useMailScheduled = () =>
  useQuery({
    queryKey: ['mail', 'scheduled'],
    queryFn: () => request<MailScheduledItem[]>('/mail/scheduled'),
  });

export function useActOnScheduled() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'cancel' | 'send-now' }) =>
      request(`/mail/scheduled/${encodeURIComponent(id)}/${action}`, { method: 'POST' }),
    onSettled: () => client.invalidateQueries({ queryKey: ['mail'] }),
  });
}
