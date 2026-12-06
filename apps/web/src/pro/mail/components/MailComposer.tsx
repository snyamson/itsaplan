'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useMailComposer } from '../hooks/useMailComposer';
import type { MailDraftSeed } from '../services/mailCompose.service';
import { mailDocument } from '../utils/mailDocument';
import MailComposerFiles from './MailComposerFiles';
import MailFrame from './MailFrame';
import MailRecipients from './MailRecipients';
import MailTemplatePicker from './MailTemplatePicker';
import MailSchedule from './MailSchedule';

export default function MailComposer({
  seed,
  onClose,
}: {
  seed: MailDraftSeed;
  onClose: () => void;
}) {
  const t = useTranslations('pro.mail');
  const { fields, files, followUp, setFollowUp, saved, send, discard, attach, detach, set } =
    useMailComposer(seed, onClose);
  const busy = send.isPending || discard.isPending;
  const body = useRef<HTMLTextAreaElement>(null);
  // A new message starts at the top, above its signature.
  useEffect(() => {
    if (seed.draftId) return;
    body.current?.focus();
    body.current?.setSelectionRange(0, 0);
  }, [seed.draftId]);
  // Sending while a file is still going or coming would send the wrong set.
  const filing = attach.isPending || detach.isPending;
  const original = seed.quoted || (fields.text === seed.text ? seed.kept : '');
  const addressed = !!(fields.to + fields.cc + fields.bcc).trim();

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
      <div className="flex items-center justify-between">
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {saved === 'saving' ? t('saving') : saved === 'saved' ? t('draftSaved') : ''}
        </p>
        <Button
          size="icon"
          variant="ghost"
          aria-label={t('close')}
          disabled={busy}
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
      <MailRecipients fields={fields} disabled={busy} onChange={set} />
      <Textarea
        ref={body}
        dir="auto"
        aria-label={t('message')}
        placeholder={t('message')}
        className="min-h-48"
        disabled={busy}
        value={fields.text}
        onChange={(event) => set({ text: event.target.value })}
      />
      <MailTemplatePicker
        text={fields.text}
        disabled={busy}
        onInsert={(template) => {
          const at = body.current?.selectionStart ?? fields.text.length;
          const after = fields.text.slice(at);
          const gap = after && !after.startsWith('\n') ? '\n' : '';
          set({ text: fields.text.slice(0, at) + template + gap + after });
        }}
      />
      {original && (
        <MailFrame
          title={t('message')}
          className="h-40 shrink-0"
          document={mailDocument(original, { showRemote: false, inline: {} })}
        />
      )}
      <MailComposerFiles
        files={files}
        busy={busy || filing}
        onAttach={(added) => attach.mutate(added)}
        onDetach={(id) => detach.mutate(id)}
      />
      {send.error && (
        <p role="alert" className="text-sm text-destructive">
          {send.error.message}
        </p>
      )}
      <label className="flex flex-wrap items-center gap-2 text-sm">
        {t('remindAfter')}
        <select
          name="followUp"
          value={followUp ?? ''}
          disabled={busy}
          onChange={(event) => setFollowUp(event.target.value ? Number(event.target.value) : null)}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="">{t('remindNone')}</option>
          {[1, 3, 7].map((days) => (
            <option key={days} value={days}>
              {days}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={busy || filing || !addressed} onClick={() => send.mutate(undefined)}>
          {t('send')}
        </Button>
        <MailSchedule
          disabled={busy || filing || !addressed}
          onSchedule={(at) => send.mutate(at)}
        />
        <Button
          variant="ghost"
          className="ms-auto"
          disabled={busy}
          onClick={() => discard.mutate()}
        >
          {t('discard')}
        </Button>
      </div>
    </section>
  );
}
