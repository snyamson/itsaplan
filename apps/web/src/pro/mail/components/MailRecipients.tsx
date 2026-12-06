import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailDraftFields } from '../services/mailCompose.service';
import MailRecipientRow from './MailRecipientRow';

const FIELD = 'h-12 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0';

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
  const row = (name: 'to' | 'cc' | 'bcc', extra?: React.ReactNode) => (
    <MailRecipientRow label={t(name)}>
      <Input
        name={name}
        dir="ltr"
        aria-label={t(name)}
        disabled={disabled}
        className={FIELD}
        value={fields[name]}
        onChange={(event) => onChange({ [name]: event.target.value })}
      />
      {extra}
    </MailRecipientRow>
  );
  return (
    <>
      {row(
        'to',
        !copies && (
          <Button type="button" size="sm" variant="ghost" onClick={() => setCopies(true)}>
            {t('cc')} / {t('bcc')}
          </Button>
        ),
      )}
      {copies && row('cc')}
      {copies && row('bcc')}
      <MailRecipientRow label={t('subject')}>
        <Input
          name="subject"
          dir="auto"
          aria-label={t('subject')}
          disabled={disabled}
          className={`${FIELD} text-base font-medium`}
          value={fields.subject}
          onChange={(event) => onChange({ subject: event.target.value })}
        />
      </MailRecipientRow>
    </>
  );
}
