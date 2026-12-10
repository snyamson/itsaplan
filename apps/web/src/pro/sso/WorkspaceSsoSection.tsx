'use client';

import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import SsoAddresses from './SsoAddresses';
import SsoDomainProof from './SsoDomainProof';
import SsoForm from './SsoForm';
import { useSsoQuery } from './sso.service';

// The form mounts once the saved settings have loaded, so it starts from them.
export default function WorkspaceSsoSection({ workspaceId }: { workspaceId: number }) {
  const t = useTranslations('sections.previews.sso');
  const saved = useSsoQuery(workspaceId).data;
  return (
    <SectionPageView title={t('title')} description={t('description')}>
      {!saved ? (
        <ListSkeleton rows={3} rowClassName="h-16" />
      ) : (
        <div className="space-y-10">
          <SsoForm
            key={saved.configured ? 'saved' : 'new'}
            workspaceId={workspaceId}
            saved={saved}
          />
          {saved.configured && <SsoDomainProof workspaceId={workspaceId} saved={saved} />}
          <SsoAddresses saved={saved} />
        </div>
      )}
    </SectionPageView>
  );
}
