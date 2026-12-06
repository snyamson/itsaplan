'use client';

import { useCallback, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { useMailComposer } from '../hooks/useMailComposer';
import type { MailDraftSeed } from '../services/mailCompose.service';
import { textToHtml } from '../utils/mailText';
import MailComposerFiles from './MailComposerFiles';
import MailComposerFooter from './MailComposerFooter';
import MailComposerHeader, { type MailComposerSize } from './MailComposerHeader';
import MailEditor from './MailEditor';
import MailFormatToolbar from './MailFormatToolbar';
import MailQuotedOriginal from './MailQuotedOriginal';
import MailRecipients from './MailRecipients';

const WINDOW: Record<MailComposerSize, string> = {
  docked:
    'fixed bottom-0 end-4 z-40 h-[38rem] max-h-[90vh] w-[34rem] max-w-[calc(100vw-2rem)] rounded-t-xl',
  minimized: 'fixed bottom-0 end-4 z-40 w-[22rem] max-w-[calc(100vw-2rem)] rounded-t-xl',
  expanded:
    'fixed left-1/2 top-1/2 z-50 h-[85vh] w-[min(64rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-xl',
};

// A writing window that stays in the corner while you read other mail: it folds down to its
// title bar, or opens out to a large window over the page.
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
  const [size, setSize] = useState<MailComposerSize>('docked');
  const [editor, setEditor] = useState<Editor | null>(null);
  const busy = send.isPending || discard.isPending;
  // A new message starts at the top, above its signature.
  const ready = useCallback(
    (created: Editor | null) => {
      setEditor(created);
      if (created && !seed.draftId) created.commands.focus('start');
    },
    [seed.draftId],
  );
  // Sending while a file is still going or coming would send the wrong set.
  const filing = attach.isPending || detach.isPending;
  const addressed = !!(fields.to + fields.cc + fields.bcc).trim();
  const title = seed.forwardOf ? t('forward') : seed.inReplyTo ? t('reply') : t('newMessage');

  return (
    <>
      {size === 'expanded' && <div aria-hidden className="fixed inset-0 z-40 bg-black/40" />}
      <section
        data-size={size}
        className={cn('flex flex-col overflow-hidden border bg-card shadow-2xl', WINDOW[size])}
      >
        <MailComposerHeader
          title={title}
          saved={saved}
          size={size}
          disabled={busy}
          onSize={setSize}
          onClose={onClose}
        />
        <div
          data-composer-body
          hidden={size === 'minimized'}
          className="flex min-h-0 flex-1 flex-col [&[hidden]]:hidden"
        >
          <MailRecipients fields={fields} disabled={busy} onChange={set} />
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            <MailEditor
              initialHtml={fields.html}
              label={t('message')}
              disabled={busy}
              onEditor={ready}
              onChange={(html, text) => set({ html, text })}
            />
            {seed.quoted && <MailQuotedOriginal html={seed.quoted} />}
          </div>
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
          <div className="border-t">
            <MailFormatToolbar editor={editor} disabled={busy} />
          </div>
          <MailComposerFooter
            text={fields.text}
            busy={busy || filing}
            cannotSend={!addressed}
            followUp={followUp}
            onFollowUp={setFollowUp}
            onInsert={(template) =>
              editor?.chain().focus().insertContent(textToHtml(template)).run()
            }
            onAttach={(added) => attach.mutate(added)}
            onSend={(at) => send.mutate(at)}
            onDiscard={() => discard.mutate()}
          />
        </div>
      </section>
    </>
  );
}
