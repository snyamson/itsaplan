import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { MailSettings } from '../services/mailSettings.service';

export default function MailVacationForm({
  autoReply,
  saving,
  onSave,
}: {
  autoReply: MailSettings['mailbox']['autoReply'];
  saving: boolean;
  onSave: (autoReply: MailSettings['mailbox']['autoReply']) => void;
}) {
  const t = useTranslations('pro.mail');
  const [reply, setReply] = useState(autoReply);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(reply);
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="autoReplyOn"
          checked={reply.enabled}
          onChange={(event) => setReply({ ...reply, enabled: event.target.checked })}
        />
        {t('autoReplyOn')}
      </label>
      {reply.enabled && (
        <>
          <Input
            name="autoReplySubject"
            dir="auto"
            maxLength={200}
            aria-label={t('autoReplySubject')}
            placeholder={t('autoReplySubject')}
            value={reply.subject}
            onChange={(event) => setReply({ ...reply, subject: event.target.value })}
          />
          <Textarea
            name="autoReplyBody"
            dir="auto"
            maxLength={10_000}
            className="min-h-40"
            aria-label={t('autoReplyBody')}
            placeholder={t('autoReplyBody')}
            value={reply.body}
            onChange={(event) => setReply({ ...reply, body: event.target.value })}
          />
        </>
      )}
      <Button type="submit" disabled={saving}>
        {t('save')}
      </Button>
    </form>
  );
}
