import { useState } from 'react';
import { useFormatter } from 'next-intl';
import type { MailMessage } from '../services/mail.service';
import { personName } from '../utils/mailPeople';
import type { ReplyKind } from '../utils/mailReply';
import MailMessageBody from './MailMessageBody';
import MailMessageHeader from './MailMessageHeader';
import MailStarButton from './MailStarButton';

// One message of a conversation: a line with the start of what was said, or opened out.
export default function MailThreadMessage({
  message,
  initiallyOpen,
  onReply,
  onStar,
}: {
  message: MailMessage;
  initiallyOpen: boolean;
  onReply: (message: MailMessage, kind: ReplyKind) => void;
  onStar: (message: MailMessage) => void;
}) {
  const format = useFormatter();
  const [open, setOpen] = useState(initiallyOpen);

  if (!open) {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-expanded={false}
        className="flex w-full cursor-pointer items-center gap-3 rounded-lg border bg-card px-4 py-3 hover:bg-muted/50"
        onClick={() => setOpen(true)}
        onKeyDown={(event) => event.key === 'Enter' && setOpen(true)}
      >
        <span dir="auto" className="w-40 shrink-0 truncate text-sm font-semibold">
          {personName(message.from)}
        </span>
        <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {message.preview}
        </span>
        <time className="shrink-0 text-xs text-muted-foreground">
          {format.dateTime(new Date(message.receivedAt), { dateStyle: 'medium' })}
        </time>
        <MailStarButton starred={message.starred} onToggle={() => onStar(message)} />
      </div>
    );
  }
  return (
    <article className="space-y-4 rounded-lg border bg-card p-4">
      <MailMessageHeader
        message={message}
        onStar={() => onStar(message)}
        onReply={(kind) => onReply(message, kind)}
        onFold={() => setOpen(false)}
      />
      <MailMessageBody message={message} />
    </article>
  );
}
