import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMailAction,
  useMailThread,
  type MailAction,
  type MailFolder,
  type MailMessage,
} from '../services/mail.service';
import type { ReplyKind } from '../utils/mailReply';
import { mailTargets } from '../utils/mailTargets';
import { useSnoozeMail } from '../services/mailExtras.service';
import MailActions from './MailActions';
import MailThreadMessage from './MailThreadMessage';

// After these the conversation is no longer where you opened it from.
const LEAVES: MailAction[] = ['archive', 'trash', 'junk', 'inbox', 'move', 'delete', 'unread'];

export default function MailThread({
  threadId,
  folders,
  folder,
  onClose,
  onReply,
  onEditDraft,
}: {
  threadId: string;
  folders: MailFolder[];
  // Undefined when the conversation was found by a search.
  folder: MailFolder | undefined;
  onClose: () => void;
  onReply: (message: MailMessage, kind: ReplyKind) => void;
  onEditDraft: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const thread = useMailThread(threadId);
  const act = useMailAction();
  const snooze = useSnoozeMail();
  const messages = thread.data?.messages;
  const marked = useRef(false);

  useEffect(() => {
    if (!messages || marked.current) return;
    marked.current = true;
    const unread = messages.filter((message) => message.unread && !message.draft);
    if (unread.length) act.mutate({ ids: unread.map(({ id }) => id), action: 'read' });
  }, [messages, act]);

  if (thread.isError) return <p className="p-4 text-sm text-destructive">{t('error')}</p>;
  if (!messages) return <Skeleton className="m-4 h-64 flex-1" />;

  const targets = mailTargets(messages, folder?.id ?? null);
  const onAction = (action: MailAction, to?: string) =>
    act.mutate(
      { ids: targets, action, folder: to },
      {
        onSuccess: ({ failed }) => {
          if (failed.length) toast.error(t('error'));
          else if (LEAVES.includes(action)) onClose();
        },
      },
    );

  return (
    <section className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="ghost" aria-label={t('back')} onClick={onClose}>
          <ArrowLeft className="rtl:rotate-180" />
        </Button>
        <MailActions
          folders={folders}
          folder={folder}
          starred={messages.some((message) => message.starred)}
          disabled={act.isPending || snooze.isPending || !targets.length}
          onAction={onAction}
          onSnooze={(until) =>
            snooze.mutate(
              { ids: targets, until },
              {
                onSuccess: ({ failed }) => {
                  if (failed.length) toast.error(t('error'));
                  else onClose();
                },
              },
            )
          }
        />
      </div>
      <h2 dir="auto" className="text-lg font-semibold">
        {messages[0]!.subject || t('noSubject')}
      </h2>
      {messages.map((message, index) => (
        <MailThreadMessage
          key={message.id}
          message={message}
          initiallyOpen={index === messages.length - 1 || message.unread}
          onReply={onReply}
          onEditDraft={onEditDraft}
        />
      ))}
    </section>
  );
}
