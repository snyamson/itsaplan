'use client';

import { useTranslations } from 'next-intl';
import SettingsRow from '@/components/common/page/SettingsRow';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export interface SamlDraft {
  entityId: string;
  signInUrl: string;
  certificate: string;
}

export default function SsoSamlFields({
  value,
  onChange,
}: {
  value: SamlDraft;
  onChange: (value: SamlDraft) => void;
}) {
  const t = useTranslations('sections.previews.sso.fields');
  return (
    <>
      <SettingsRow
        title={t('entryPoint')}
        description=""
        control={
          <Input
            aria-label={t('entryPoint')}
            dir="ltr"
            className="w-40 shrink-0 sm:w-72"
            value={value.signInUrl}
            onChange={(event) => onChange({ ...value, signInUrl: event.target.value })}
          />
        }
      />
      <SettingsRow
        title={t('entityId')}
        description=""
        control={
          <Input
            aria-label={t('entityId')}
            dir="ltr"
            className="w-40 shrink-0 sm:w-72"
            value={value.entityId}
            onChange={(event) => onChange({ ...value, entityId: event.target.value })}
          />
        }
      />
      <SettingsRow
        title={t('certificate')}
        description=""
        control={
          <Textarea
            aria-label={t('certificate')}
            dir="ltr"
            rows={4}
            className="[field-sizing:fixed] h-28 w-40 shrink-0 font-mono text-xs sm:w-72"
            value={value.certificate}
            onChange={(event) => onChange({ ...value, certificate: event.target.value })}
          />
        }
      />
    </>
  );
}
