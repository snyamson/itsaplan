import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailDraftFields } from '../services/mailCompose.service';

export default function MailRecipients({
  fields,
  disabled,
  onChange,
}: {
  fields: MailDraftFields;
  disabled: boolean;
  onChange: (patch: Partial<MailDraftFields>) => void;
}) {
  const t = useTranslations('pro.mail');
  const [copies, setCopies] = useState(!!(fields.cc || fields.bcc));
  const input = (name: 'to' | 'cc' | 'bcc' | 'subject') => (
    <Input
      name={name}
      dir={name === 'subject' ? 'auto' : 'ltr'}
      aria-label={t(name)}
      placeholder={t(name)}
      disabled={disabled}
      value={fields[name]}
      onChange={(event) => onChange({ [name]: event.target.value })}
    />
  );
  return (
    <>
      <div className="flex gap-2">
        {input('to')}
        {!copies && (
          <Button type="button" variant="ghost" onClick={() => setCopies(true)}>
            {t('cc')} / {t('bcc')}
          </Button>
        )}
      </div>
      {copies && input('cc')}
      {copies && input('bcc')}
      {input('subject')}
    </>
  );
}
