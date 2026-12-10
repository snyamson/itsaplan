'use client';

import { useTranslations } from 'next-intl';
import CopyableValue from '@/components/common/page/CopyableValue';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsSection from '@/components/common/page/SettingsSection';
import type { SsoSettings } from './sso.service';

// What the identity provider is told about this app.
export default function SsoAddresses({ saved }: { saved: SsoSettings }) {
  const t = useTranslations('sections.previews.sso');
  const pro = useTranslations('pro.sso');
  const tCommon = useTranslations('common');
  return (
    <SettingsSection title={pro('addresses')} description={t('providerHint')}>
      <SettingsCard className="space-y-4 p-4">
        <CopyableValue
          title={t('fields.acsUrl')}
          value={saved.acsUrl}
          copyLabel={tCommon('copy')}
        />
        <CopyableValue
          title={t('fields.spEntityId')}
          value={saved.spEntityId}
          copyLabel={tCommon('copy')}
        />
        <CopyableValue
          title={pro('redirectUri')}
          value={saved.redirectUri}
          copyLabel={tCommon('copy')}
        />
      </SettingsCard>
    </SettingsSection>
  );
}
