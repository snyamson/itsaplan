'use client';

import { useFormatter } from 'next-intl';
import { cn } from '@/lib/utils';
import type { RequestMessage } from './forms.service';

export default function RequestMessages({ messages }: { messages: RequestMessage[] }) {
  const format = useFormatter();
  if (messages.length === 0) return null;
  return (
    <ul className="space-y-2">
      {messages.map((message) => (
        <li
          key={message.id}
          className={cn(
            'rounded-md border border-border/60 p-3 text-sm',
            !message.fromSender && 'bg-muted/60',
          )}
        >
          <div className="mb-1 flex justify-between gap-3 text-xs text-muted-foreground">
            <span dir="auto">{message.authorName}</span>
            <span>
              {format.dateTime(new Date(message.createdAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>
          <p dir="auto" className="wrap-break-word whitespace-pre-wrap">
            {message.body}
          </p>
        </li>
      ))}
    </ul>
  );
}
