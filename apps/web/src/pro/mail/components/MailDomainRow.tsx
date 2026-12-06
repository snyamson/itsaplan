import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MailDomain } from '../services/mailSettings.service';

const LABELS = {
  mx: 'recordMx',
  spf: 'recordSpf',
  dkim: 'recordDkim',
  dmarc: 'recordDmarc',
} as const;
const STATUS = { ok: 'recordOk', missing: 'recordMissing', unknown: 'recordUnknown' } as const;
const SERVICES = {
  cloudflare: 'providerCloudflare',
  resend: 'providerResend',
  ses: 'providerSes',
  none: 'providerNone',
} as const;

export default function MailDomainRow({
  domain,
  busy,
  onSetup,
}: {
  domain: MailDomain;
  busy: boolean;
  onSetup: (record: string, replaceMx: boolean, onRefused: (reason: string) => void) => void;
}) {
  const t = useTranslations('pro.mail');
  // Only the record that would replace the receiving service can be refused.
  const [refused, setRefused] = useState<string | null>(null);
  const service = (id: string) => t(SERVICES[id as keyof typeof SERVICES] ?? 'providerNone');

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <span dir="ltr" className="font-medium">
          {domain.hostname}
        </span>
        <span className="text-xs text-muted-foreground">
          {t('domainReceiving', { service: service(domain.receiving) })} ·{' '}
          {t('domainSending', { service: service(domain.sending) })}
        </span>
      </div>
      {domain.unchecked && <p className="text-sm text-muted-foreground">{t('domainUnchecked')}</p>}
      <ul className="space-y-1 text-sm">
        {domain.checks.map((check) => (
          <li key={check.record} className="flex flex-wrap items-center gap-2">
            <span className="w-28">{t(LABELS[check.record as keyof typeof LABELS])}</span>
            <span
              className={cn(
                check.status === 'ok' ? 'text-green-700' : 'text-destructive',
                check.status === 'unknown' && 'text-muted-foreground',
              )}
            >
              {t(STATUS[check.status as keyof typeof STATUS] ?? 'recordUnknown')}
            </span>
            {check.status === 'missing' && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => onSetup(check.record, false, setRefused)}
              >
                {t('setupRecord')}
              </Button>
            )}
            {check.record === 'dmarc' && check.found.length > 1 && (
              <span role="alert" className="text-destructive">
                {t('duplicateRecords')}
              </span>
            )}
          </li>
        ))}
      </ul>
      {refused && (
        <div className="space-y-1 text-sm">
          <p role="alert" className="text-destructive">
            {refused}
          </p>
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => onSetup('mx', true, setRefused)}
          >
            {t('replaceMx')}
          </Button>
        </div>
      )}
    </div>
  );
}
