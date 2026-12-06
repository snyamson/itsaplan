import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useMailAction,
  useMailThread,
  type MailAction,
  type MailFolder,
  type MailMessage,
} from '../services/mail.service';
import { useSnoozeMail } from '../services/mailExtras.service';
import type { ReplyKind } from '../utils/mailReply';
import { mailTargets } from '../utils/mailTargets';
import MailReadingToolbar from './MailReadingToolbar';
import MailReplyBar from './MailReplyBar';
import MailThreadMessage from './MailThreadMessage';

// After these the conversation is no longer where you opened it from.
const LEAVES: MailAction[] = ['archive', 'trash', 'junk', 'inbox', 'move', 'delete', 'unread'];

// A conversation: what can be done with it above, its messages, and how to answer below.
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
  // The answer goes to the latest message that is not a draft of your own.
  const answerTo = messages.findLast((message) => !message.draft);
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
  const reply = (kind: ReplyKind) => answerTo && onReply(answerTo, kind);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <MailReadingToolbar
        folders={folders}
        folder={folder}
        starred={messages.some((message) => message.starred)}
        canReply={!!answerTo}
        disabled={act.isPending || snooze.isPending || !targets.length}
        onBack={onClose}
        onAction={onAction}
        onReply={reply}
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
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-5 md:px-6">
          <h2 dir="auto" className="text-xl font-semibold">
            {messages[0]!.subject || t('noSubject')}
          </h2>
          {messages.map((message, index) => (
            <MailThreadMessage
              key={message.id}
              message={message}
              initiallyOpen={index === messages.length - 1 || message.unread}
              onEditDraft={onEditDraft}
            />
          ))}
          {answerTo && <MailReplyBar onReply={reply} />}
        </div>
      </div>
    </section>
  );
}
