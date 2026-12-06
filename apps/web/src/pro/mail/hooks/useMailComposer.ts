'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api/core/client';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import {
  attachMailFile,
  cancelMailSend,
  detachMailFile,
  mailDraftStore,
  sendMailDraft,
  type MailDraftFields,
  type MailDraftSeed,
} from '../services/mailCompose.service';
import { MailDraftSaver } from '../utils/mailDraftSaver';
import { textToHtml } from '../utils/mailText';

const SAVE_AFTER_MS = 2000;

export function useMailComposer(seed: MailDraftSeed, onClose: () => void) {
  const t = useTranslations('pro.mail');
  const client = useQueryClient();
  const [fields, setFields] = useState<MailDraftFields>({
    to: seed.to,
    cc: seed.cc,
    bcc: seed.bcc,
    subject: seed.subject,
    text: seed.text,
    html: seed.bodyHtml ?? textToHtml(seed.text),
  });
  const [files, setFiles] = useState(seed.attachments);
  const [saved, setSaved] = useState<'saving' | 'saved' | null>(null);
  // Days to wait for a reply before being reminded; none by default.
  const [followUp, setFollowUp] = useState<number | null>(null);
  const [saver] = useState(() => {
    const created = new MailDraftSaver(mailDraftStore(seed, setFiles));
    created.id = seed.draftId ?? null;
    return created;
  });
  const latest = useRef(fields);
  latest.current = fields;
  const dirty = useRef(false);
  // Set once the draft is sent or thrown away: nothing may save it after that.
  const closed = useRef(false);

  const refresh = () => client.invalidateQueries({ queryKey: ['mail'] });

  const save = async () => {
    dirty.current = false;
    setSaved('saving');
    try {
      const id = await saver.save(latest.current);
      setSaved('saved');
      return id;
    } catch (error) {
      // Still unsaved, so leaving tries again.
      dirty.current = true;
      setSaved(null);
      throw error;
    }
  };

  const flush = useRef(async () => {});
  flush.current = async () => {
    if (closed.current || !dirty.current) return;
    try {
      await save();
    } catch {
      toast.error(t('error'));
    }
  };

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => void flush.current(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [fields]);

  useEffect(() => {
    // A forward is saved at once, so the files it carries show.
    if (seed.forwardOf && !seed.draftId) {
      dirty.current = true;
      void flush.current();
    }
    // Leaving keeps what was typed.
    return () => void flush.current().then(refresh);
    // The seed does not change while the composer is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // For as long as the engine holds the message, the notice offers to take it back.
  const announceSent = (result: { id: string; undoMs?: number }) =>
    toast.success(t('sentToast'), {
      duration: result.undoMs,
      action: result.undoMs
        ? {
            label: t('undo'),
            onClick: () =>
              void cancelMailSend(result.id)
                .then(() => toast.success(t('undone')))
                // The engine refuses once it has started to send.
                .catch((error: unknown) =>
                  toast.error(
                    error instanceof ApiError && error.status === 409 ? t('undoLate') : t('error'),
                  ),
                )
                .finally(refresh),
          }
        : undefined,
    });

  const send = useMutation({
    meta: { suppressErrorToast: true },
    mutationFn: async (scheduledAt?: string) => {
      closed.current = true;
      try {
        if (!latest.current.subject.trim()) {
          latest.current = { ...latest.current, subject: t('noSubject') };
        }
        return await sendMailDraft(await save(), scheduledAt, followUp ?? undefined);
      } catch (error) {
        closed.current = false;
        throw error;
      }
    },
    onSuccess: (result) => {
      void refresh();
      announceSent(result);
      onClose();
    },
    // With the composer gone there is nowhere on the page to say it.
    onError: (error) => {
      if (mounted.current) return;
      toast.error(error.message);
      void flush.current();
    },
  });

  const discard = useMutation({
    mutationFn: async () => {
      closed.current = true;
      try {
        await saver.discard();
      } catch (error) {
        closed.current = false;
        throw error;
      }
    },
    onSuccess: () => {
      void refresh();
      onClose();
    },
  });

  const attach = useMutation({
    mutationFn: async (added: File[]) => {
      const id = await save();
      for (const file of added) setFiles(await attachMailFile(id, file));
    },
  });

  const detach = useMutation({
    mutationFn: async (fileId: string) => setFiles(await detachMailFile(saver.id!, fileId)),
  });

  return {
    fields,
    files,
    followUp,
    setFollowUp,
    saved,
    send,
    discard,
    attach,
    detach,
    set: (patch: Partial<MailDraftFields>) => {
      dirty.current = true;
      setSaved(null);
      setFields((current) => ({ ...current, ...patch }));
    },
  };
}
