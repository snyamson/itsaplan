import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailSettings } from '../services/mailSettings.service';
import MailConfirmButton from './MailConfirmButton';
import MailSelect from './MailSelect';

export default function MailAliases({
  aliases,
  domains,
  busy,
  onAdd,
  onRemove,
}: {
  aliases: MailSettings['aliases'];
  domains: MailSettings['aliasDomains'];
  busy: boolean;
  onAdd: (alias: { domainId: string; localPart: string }) => void;
  onRemove: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const [name, setName] = useState('');
  const [domainId, setDomainId] = useState(domains[0]?.id ?? '');

  return (
    <div className="space-y-2">
      {aliases.length === 0 && <p className="text-sm">{t('noAliases')}</p>}
      <ul className="space-y-1">
        {aliases.map((alias) => (
          <li key={alias.id} className="flex items-center gap-2 text-sm">
            <span dir="ltr" className="flex-1">
              {alias.address}
            </span>
            <MailConfirmButton confirm={t('confirmRemove')} onConfirm={() => onRemove(alias.id)}>
              {t('remove')}
            </MailConfirmButton>
          </li>
        ))}
      </ul>
      {domains.length > 0 && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onAdd({ domainId, localPart: name.trim() });
            setName('');
          }}
        >
          <Input
            required
            dir="ltr"
            className="w-44"
            maxLength={64}
            aria-label={t('aliasName')}
            placeholder={t('aliasName')}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <span>@</span>
          <MailSelect
            name="aliasDomain"
            value={domainId}
            onChange={setDomainId}
            options={domains.map((domain) => [domain.id, domain.hostname] as const)}
          />
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>
            {t('addAlias')}
          </Button>
        </form>
      )}
    </div>
  );
}
