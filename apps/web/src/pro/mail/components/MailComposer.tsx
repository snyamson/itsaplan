'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Textarea } from '@/components/ui/textarea';
import { useMailComposer } from '../hooks/useMailComposer';
import type { MailDraftSeed } from '../services/mailCompose.service';
import MailComposerFiles from './MailComposerFiles';
import MailComposerFooter from './MailComposerFooter';
import MailComposerHeader from './MailComposerHeader';
import MailQuotedOriginal from './MailQuotedOriginal';
import MailRecipients from './MailRecipients';

// A page for writing: a card with room for the message, centred in the space it is given.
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
  const title = seed.forwardOf ? t('forward') : seed.inReplyTo ? t('reply') : t('newMessage');

  return (
    <section className="flex min-h-0 flex-1 justify-center overflow-y-auto p-3 md:p-6">
      <div className="flex min-h-[32rem] w-full max-w-4xl flex-col rounded-xl border bg-card shadow-sm">
        <MailComposerHeader title={title} saved={saved} disabled={busy} onClose={onClose} />
        <MailRecipients fields={fields} disabled={busy} onChange={set} />
        <Textarea
          ref={body}
          dir="auto"
          aria-label={t('message')}
          placeholder={t('message')}
          className="min-h-80 flex-1 resize-none rounded-none border-0 bg-transparent px-5 py-4 text-base leading-7 shadow-none focus-visible:ring-0"
          disabled={busy}
          value={fields.text}
          onChange={(event) => set({ text: event.target.value })}
        />
        {original && <MailQuotedOriginal html={original} />}
        <MailComposerFiles
          files={files}
          busy={busy || filing}
          onDetach={(id) => detach.mutate(id)}
        />
        {send.error && (
          <p role="alert" className="border-t px-5 py-2 text-sm text-destructive">
            {send.error.message}
          </p>
        )}
        <MailComposerFooter
          text={fields.text}
          busy={busy || filing}
          cannotSend={!addressed}
          followUp={followUp}
          onFollowUp={setFollowUp}
          onInsert={(template) => {
            const at = body.current?.selectionStart ?? fields.text.length;
            const after = fields.text.slice(at);
            const gap = after && !after.startsWith('\n') ? '\n' : '';
            set({ text: fields.text.slice(0, at) + template + gap + after });
          }}
          onAttach={(added) => attach.mutate(added)}
          onSend={(at) => send.mutate(at)}
          onDiscard={() => discard.mutate()}
        />
      </div>
    </section>
  );
}
