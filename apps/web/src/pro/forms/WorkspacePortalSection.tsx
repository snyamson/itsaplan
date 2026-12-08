'use client';

import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import WorkspacePortalForm from './WorkspacePortalForm';
import WorkspacePortalLogos from './WorkspacePortalLogos';
import { usePortalSettingsQuery } from './portal.service';

// The form mounts once the saved settings have loaded, so it starts from them.
export default function WorkspacePortalSection({ workspaceId }: { workspaceId: number }) {
  const t = useTranslations('sections.previews.portal');
  const saved = usePortalSettingsQuery(workspaceId).data;
  return (
    <SectionPageView title={t('title')} description={t('description')}>
      {!saved ? (
        <ListSkeleton rows={3} rowClassName="h-16" />
      ) : (
        <div className="space-y-10">
          <WorkspacePortalForm workspaceId={workspaceId} saved={saved} />
          <WorkspacePortalLogos workspaceId={workspaceId} saved={saved} />
        </div>
      )}
    </SectionPageView>
  );
}
