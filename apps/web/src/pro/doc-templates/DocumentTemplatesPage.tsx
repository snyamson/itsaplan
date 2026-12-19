'use client';

import { useTranslations } from 'next-intl';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import PageHeader from '@/components/common/page/PageHeader';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import { useShellRoute } from '@/hooks/useShellRoute';
import DocumentTopBar from '@/features/documents/components/DocumentTopBar';
import DocumentsCrumbs from '@/features/documents/components/DocumentsCrumbs';
import TemplateGroup from './TemplateGroup';
import { useTemplatesQuery } from './templates.service';

// The page templates a new page starts from and the blocks "/" puts into a page.
export default function DocumentTemplatesPage() {
  const t = useTranslations('pro.templates');
  const spaceKey = useShellRoute().projectKey ?? '';
  const workspaceId = useCurrentWorkspace()?.id;
  const { data } = useTemplatesQuery(workspaceId);
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <DocumentTopBar>
        <DocumentsCrumbs spaceKey={spaceKey} current={t('title')} />
      </DocumentTopBar>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-8 px-4 pt-4 pb-24 sm:px-6 sm:pt-6 lg:px-7 lg:pt-7">
          <PageHeader className="mb-0" title={t('title')} description={t('description')} />
          {!data || !workspaceId ? (
            <ListSkeleton rows={4} rowClassName="h-10" />
          ) : (
            <>
              {(['page', 'block'] as const).map((kind) => (
                <TemplateGroup
                  key={kind}
                  workspaceId={workspaceId}
                  kind={kind}
                  title={t(kind === 'page' ? 'pages' : 'blocks')}
                  templates={data.items.filter((one) => one.kind === kind)}
                  canChange={data.canChange}
                />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
