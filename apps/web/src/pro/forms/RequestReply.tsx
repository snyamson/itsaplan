'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useReply } from './forms.service';

export default function RequestReply({
  projectKey,
  requestId,
}: {
  projectKey: string;
  requestId: number;
}) {
  const t = useTranslations('pro.forms');
  const dock = useTranslations('sections.previews.forms.dock');
  const reply = useReply(projectKey, requestId);
  const [body, setBody] = useState('');
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        reply.mutate(body, {
          onSuccess: ({ emailed }) => {
            if (emailed) toast.success(t('emailed'));
            else toast.warning(t('notEmailed'));
            setBody('');
          },
        });
      }}
    >
      <Textarea
        aria-label={dock('reply')}
        placeholder={t('write')}
        dir="auto"
        maxLength={5000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" size="sm" disabled={!body.trim() || reply.isPending}>
        {dock('reply')}
      </Button>
    </form>
  );
}
