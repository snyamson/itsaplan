'use client';

import { useTranslations } from 'next-intl';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsSection from '@/components/common/page/SettingsSection';
import { useBrandQuery } from './brand.service';
import GodBrandLogo from './GodBrandLogo';
import GodBrandName from './GodBrandName';

export default function GodBrandSection() {
  const t = useTranslations('pro.brand');
  const { data } = useBrandQuery();
  if (!data) return null;
  return (
    <div className="mt-10">
      <SettingsSection title={t('title')}>
        <SettingsCard>
          <GodBrandName name={data.name ?? ''} />
          <GodBrandLogo hasLogo={data.logoUrl !== null} />
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}
