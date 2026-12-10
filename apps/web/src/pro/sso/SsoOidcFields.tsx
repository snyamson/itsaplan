'use client';

import { useTranslations } from 'next-intl';
import SettingsRow from '@/components/common/page/SettingsRow';
import { Input } from '@/components/ui/input';

export interface OidcDraft {
  issuer: string;
  clientId: string;
  clientSecret: string;
}

export default function SsoOidcFields({
  value,
  hasSecret,
  onChange,
}: {
  value: OidcDraft;
  hasSecret: boolean;
  onChange: (value: OidcDraft) => void;
}) {
  const t = useTranslations('pro.sso');
  return (
    <>
      <SettingsRow
        title={t('issuer')}
        description={t('issuerHint')}
        control={
          <Input
            aria-label={t('issuer')}
            dir="ltr"
            className="w-40 shrink-0 sm:w-72"
            value={value.issuer}
            onChange={(event) => onChange({ ...value, issuer: event.target.value })}
          />
        }
      />
      <SettingsRow
        title={t('clientId')}
        description=""
        control={
          <Input
            aria-label={t('clientId')}
            dir="ltr"
            className="w-40 shrink-0 sm:w-72"
            value={value.clientId}
            onChange={(event) => onChange({ ...value, clientId: event.target.value })}
          />
        }
      />
      <SettingsRow
        title={t('clientSecret')}
        description={hasSecret ? t('secretKept') : ''}
        control={
          <Input
            aria-label={t('clientSecret')}
            type="password"
            autoComplete="off"
            dir="ltr"
            className="w-40 shrink-0 sm:w-72"
            value={value.clientSecret}
            onChange={(event) => onChange({ ...value, clientSecret: event.target.value })}
          />
        }
      />
    </>
  );
}
