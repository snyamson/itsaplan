'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useWriteOnThread } from './public.service';

export default function PublicWrite({ token }: { token: string }) {
  const t = useTranslations('pro.forms');
  const write = useWriteOnThread(token);
  const [body, setBody] = useState('');
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        write.mutate(body, {
          onSuccess: () => {
            toast.success(t('messageSent'));
            setBody('');
          },
        });
      }}
    >
      <Textarea
        aria-label={t('write')}
        placeholder={t('write')}
        dir="auto"
        maxLength={5000}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" size="sm" disabled={!body.trim() || write.isPending}>
        {t('send')}
      </Button>
    </form>
  );
}
