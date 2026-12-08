'use client';

import { useTranslations } from 'next-intl';
import RequestMessages from './RequestMessages';
import type { Answer, RequestMessage } from './forms.service';

// What was sent and said, as the team and the sender both read it. All of it is a
// stranger's text, shown as text.
export default function RequestBody({
  message,
  answers,
  messages,
}: {
  message: string;
  answers: Answer[];
  messages: RequestMessage[];
}) {
  const t = useTranslations('pro.forms');
  return (
    <div className="space-y-4">
      <p dir="auto" className="text-sm wrap-break-word whitespace-pre-wrap">
        {message}
      </p>
      {answers.length > 0 && (
        <dl className="space-y-2 text-sm">
          {answers.map((answer, index) => (
            <div key={index}>
              <dt dir="auto" className="text-xs text-muted-foreground">
                {answer.label}
              </dt>
              <dd dir="auto" className="wrap-break-word whitespace-pre-wrap">
                {answer.type === 'checkbox' ? t('checked') : answer.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <RequestMessages messages={messages} />
    </div>
  );
}
