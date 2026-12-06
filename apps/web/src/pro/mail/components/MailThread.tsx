import { useEffect, useRef, useState } from 'react';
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
import { useDiscardMailDraft } from '../services/mailCompose.service';
import { useSnoozeMail } from '../services/mailExtras.service';
import { arrangeThread } from '../utils/mailThreadView';
import type { ReplyKind } from '../utils/mailReply';
import { mailTargets } from '../utils/mailTargets';
import MailDraftBar from './MailDraftBar';
import MailReadingToolbar from './MailReadingToolbar';
import MailReplyBar from './MailReplyBar';
import MailThreadGroup from './MailThreadGroup';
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
  const discardDraft = useDiscardMailDraft();
  // A folded group, by the number of its first message, that has been opened.
  const [opened, setOpened] = useState<Set<string>>(new Set());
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
  const { items, drafts } = arrangeThread(messages);
  const latest = messages.findLast((message) => !message.draft);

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
          {items.map((item) =>
            item.type === 'group' && !opened.has(item.hidden[0]!.id) ? (
              <MailThreadGroup
                key={item.hidden[0]!.id}
                count={item.hidden.length}
                onOpen={() => setOpened(new Set(opened).add(item.hidden[0]!.id))}
              />
            ) : (
              (item.type === 'group' ? item.hidden : [item.message]).map((message) => (
                <MailThreadMessage
                  key={message.id}
                  message={message}
                  initiallyOpen={item.type === 'message' && (message === latest || message.unread)}
                  onReply={onReply}
                  onStar={(starred) =>
                    act.mutate({ ids: [starred.id], action: starred.starred ? 'unstar' : 'star' })
                  }
                />
              ))
            ),
          )}
          <MailDraftBar
            drafts={drafts}
            onEdit={onEditDraft}
            onDiscard={(id) => discardDraft.mutate(id)}
          />
          {answerTo && <MailReplyBar onReply={reply} />}
        </div>
      </div>
    </section>
  );
}
