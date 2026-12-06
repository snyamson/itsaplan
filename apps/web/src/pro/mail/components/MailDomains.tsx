import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddDomain,
  useMailDomains,
  useSetupDomainRecord,
} from '../services/mailSettings.service';
import MailDomainRow from './MailDomainRow';

export default function MailDomains() {
  const t = useTranslations('pro.mail');
  const domains = useMailDomains();
  const add = useAddDomain();
  const setup = useSetupDomainRecord();
  const [hostname, setHostname] = useState('');

  return (
    <div className="space-y-3">
      {domains.isPending && <Skeleton className="h-24 w-full" />}
      {domains.isError && <p className="text-sm text-destructive">{t('error')}</p>}
      {domains.data?.length === 0 && <p className="text-sm">{t('noDomains')}</p>}
      {domains.data?.map((domain) => (
        <MailDomainRow
          key={domain.id}
          domain={domain}
          busy={setup.isPending}
          onSetup={(record, replaceMx, onRefused) =>
            setup.mutate(
              { domainId: domain.id, record, replaceMx },
              {
                onSuccess: () => onRefused(''),
                onError: (error) => onRefused(error.message),
              },
            )
          }
        />
      ))}
      <Button variant="outline" size="sm" onClick={() => void domains.refetch()}>
        {t('checkAgain')}
      </Button>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate(hostname.trim(), { onSuccess: () => setHostname('') });
        }}
      >
        <Input
          required
          dir="ltr"
          className="w-72"
          aria-label={t('domainName')}
          placeholder={t('domainName')}
          value={hostname}
          onChange={(event) => setHostname(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={add.isPending || !hostname.trim()}>
          {t('addDomain')}
        </Button>
      </form>
    </div>
  );
}
