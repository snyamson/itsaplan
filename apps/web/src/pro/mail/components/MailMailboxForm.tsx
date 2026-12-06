import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { MailboxPatch, MailSettings } from '../services/mailSettings.service';
import { signatureText } from '../utils/mailSignature';

export default function MailMailboxForm({
  mailbox,
  saving,
  onSave,
}: {
  mailbox: MailSettings['mailbox'];
  saving: boolean;
  onSave: (patch: MailboxPatch) => void;
}) {
  const t = useTranslations('pro.mail');
  const [name, setName] = useState(mailbox.displayName ?? '');
  const [signature, setSignature] = useState(signatureText(mailbox.signature));
  const [reply, setReply] = useState(mailbox.autoReply);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ displayName: name.trim(), signature, autoReply: reply });
      }}
    >
      <p dir="ltr" className="text-sm text-muted-foreground">
        {mailbox.address}
      </p>
      <label className="block space-y-1 text-sm">
        <span>{t('senderName')}</span>
        <Input
          name="displayName"
          dir="auto"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="block space-y-1 text-sm">
        <span>{t('signature')}</span>
        <Textarea
          name="signature"
          dir="auto"
          maxLength={10_000}
          className="min-h-24"
          value={signature}
          onChange={(event) => setSignature(event.target.value)}
        />
        <span className="text-xs text-muted-foreground">{t('signatureHint')}</span>
      </label>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-sm font-medium">{t('autoReply')}</legend>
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
              aria-label={t('autoReplyBody')}
              placeholder={t('autoReplyBody')}
              value={reply.body}
              onChange={(event) => setReply({ ...reply, body: event.target.value })}
            />
          </>
        )}
      </fieldset>
      <Button type="submit" disabled={saving}>
        {t('save')}
      </Button>
    </form>
  );
}
