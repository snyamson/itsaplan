import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { MailFolder, MailMessage, MailSummary } from '../services/mail.service';
import { openMailDraft, type MailDraftSeed } from '../services/mailCompose.service';
import { useMailSettings } from '../services/mailSettings.service';
import { withSignature } from '../utils/mailSignature';
import { replyDraft, type ReplyKind } from '../utils/mailReply';
import MailBrowser from './MailBrowser';
import MailComposer from './MailComposer';
import MailFolderMenu, { type MailView } from './MailFolderMenu';
import MailFollowUps from './MailFollowUps';
import MailRules from './MailRules';
import MailScheduled from './MailScheduled';
import MailSettings from './MailSettings';
import MailSnoozed from './MailSnoozed';
import MailThread from './MailThread';

const BLANK: MailDraftSeed = {
  to: '',
  cc: '',
  bcc: '',
  subject: '',
  text: '',
  quoted: '',
  attachments: [],
};

export default function MailScreen({
  address,
  folders,
}: {
  address: string;
  folders: MailFolder[];
}) {
  const t = useTranslations('pro.mail');
  const inbox = folders.find((folder) => folder.role === 'inbox') ?? folders[0];
  const [folderId, setFolderId] = useState(inbox?.id ?? '');
  const [view, setView] = useState<MailView | null>(null);
  const [open, setOpen] = useState<{ threadId: string; searched: boolean } | null>(null);
  // Each composer is its own: the number remounts it for the next draft.
  const [writing, setWriting] = useState<{ number: number; seed: MailDraftSeed } | null>(null);
  const folder = folders.find(({ id }) => id === folderId);
  const signature = useMailSettings().data?.mailbox.signature ?? null;

  const write = (seed: MailDraftSeed) =>
    setWriting((current) => ({
      number: (current?.number ?? 0) + 1,
      seed: withSignature(seed, signature),
    }));
  const editDraft = (id: string) =>
    void openMailDraft(id)
      .then(write)
      .catch(() => toast.error(t('error')));
  const openMessage = (message: MailSummary, searched: boolean) => {
    if (!searched && folder?.role === 'drafts') return editDraft(message.id);
    setWriting(null);
    setOpen({ threadId: message.threadId, searched });
  };
  const reply = (message: MailMessage, kind: ReplyKind) =>
    write({ ...BLANK, ...replyDraft(message, kind, address) });
  const leave = () => {
    setOpen(null);
    setWriting(null);
  };
  const reading = !!(open || writing);

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <h1 className="sr-only">{t('title')}</h1>
      <MailFolderMenu
        folders={folders}
        current={view ?? folderId}
        onFolder={(id) => {
          setFolderId(id);
          setView(null);
          leave();
        }}
        onView={(next) => {
          setView(next);
          leave();
        }}
      />
      {view === 'rules' && <MailRules folders={folders} />}
      {view === 'scheduled' && <MailScheduled />}
      {view === 'settings' && <MailSettings />}
      {view === 'followUps' && <MailFollowUps />}
      {view === 'snoozed' && (
        <MailSnoozed
          onOpen={(threadId) => {
            setView(null);
            setWriting(null);
            setOpen({ threadId, searched: true });
          }}
        />
      )}
      {!view && (
        <>
          <MailBrowser
            key={folderId}
            folderId={folderId}
            selected={open?.threadId ?? null}
            hide={writing ? 'all' : open ? 'phone' : 'none'}
            onWrite={() => write(BLANK)}
            onOpen={openMessage}
          />
          <div
            className={reading ? 'flex min-h-0 min-w-0 flex-1 flex-col' : 'hidden flex-1 md:flex'}
          >
            {writing ? (
              <MailComposer
                key={writing.number}
                seed={writing.seed}
                // A send that finishes late must not close the next draft.
                onClose={() =>
                  setWriting((current) => (current?.number === writing.number ? null : current))
                }
              />
            ) : open ? (
              <MailThread
                key={open.threadId}
                threadId={open.threadId}
                folders={folders}
                folder={open.searched ? undefined : folder}
                onClose={() => setOpen(null)}
                onReply={reply}
                onEditDraft={editDraft}
              />
            ) : (
              <p className="m-auto text-sm text-muted-foreground">{t('selectMessage')}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
