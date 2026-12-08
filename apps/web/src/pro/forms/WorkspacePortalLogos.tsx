'use client';

import { useTranslations } from 'next-intl';
import SettingsCard from '@/components/common/page/SettingsCard';
import SettingsSection from '@/components/common/page/SettingsSection';
import WorkspacePortalLogo from './WorkspacePortalLogo';
import type { PortalSettings } from './portal.service';

export default function WorkspacePortalLogos({
  workspaceId,
  saved,
}: {
  workspaceId: number;
  saved: PortalSettings;
}) {
  const t = useTranslations('sections.previews.portal');
  return (
    <SettingsSection title={t('logo')} description={t('logoHint')}>
      <SettingsCard className="grid gap-4 p-4 sm:grid-cols-2">
        <WorkspacePortalLogo workspaceId={workspaceId} theme="light" set={saved.logoLight} />
        <WorkspacePortalLogo workspaceId={workspaceId} theme="dark" set={saved.logoDark} />
      </SettingsCard>
    </SettingsSection>
  );
}
