import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import MailSelect from './MailSelect';

export default function MailNewMailboxForm({
  domains,
  creating,
  onCreate,
}: {
  domains: { id: string; hostname: string }[];
  creating: boolean;
  // `reset` empties the form; the caller uses it once the mailbox is made, so a failure keeps what was typed.
  onCreate: (
    input: { localPart: string; domainId: string; displayName?: string },
    reset: () => void,
  ) => void;
}) {
  const t = useTranslations('pro.mail');
  const [localPart, setLocalPart] = useState('');
  const [domainId, setDomainId] = useState(domains[0]?.id ?? '');
  const [displayName, setDisplayName] = useState('');
  const name = localPart.trim();
  const valid = /^[A-Za-z0-9._+-]{1,64}$/.test(name);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate(
          {
            localPart: name,
            domainId,
            ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
          },
          () => {
            setLocalPart('');
            setDisplayName('');
          },
        );
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Input
          name="localPart"
          dir="ltr"
          maxLength={64}
          className="w-48"
          aria-label={t('addressName')}
          placeholder={t('addressName')}
          value={localPart}
          onChange={(event) => setLocalPart(event.target.value)}
        />
        <span>@</span>
        <MailSelect
          name="domainId"
          value={domainId}
          onChange={setDomainId}
          options={domains.map((domain) => [domain.id, domain.hostname] as const)}
        />
      </div>
      <Input
        name="displayName"
        dir="auto"
        maxLength={100}
        className="max-w-sm"
        aria-label={t('senderName')}
        placeholder={t('senderName')}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
      />
      <Button type="submit" disabled={creating || !valid || !domainId}>
        {t('createMailbox')}
      </Button>
    </form>
  );
}
