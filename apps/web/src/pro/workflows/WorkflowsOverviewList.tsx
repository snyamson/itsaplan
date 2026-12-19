'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import ListPager from '@/components/common/ListPager';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { usePaging } from '@/hooks/usePaging';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { settingsPath } from '@/utils/paths';
import { useWorkflowTriggerName } from './useWorkflowTriggerName';
import WorkflowFavoriteButton from './WorkflowFavoriteButton';
import WorkflowStatus from './WorkflowStatus';
import { useOverviewWorkflows, type WorkflowScope } from './overview.service';

// The workflows of a scope, each opening in the settings of its project.
export default function WorkflowsOverviewList({ scope }: { scope: WorkflowScope }) {
  const t = useTranslations('pro.workflows');
  const format = useFormatter();
  const ws = useWorkspaceSlug();
  const triggerName = useWorkflowTriggerName();
  const paging = usePaging();
  const { data } = useOverviewWorkflows(scope, paging.params);
  if (!data) return <ListSkeleton rows={4} rowClassName="h-12" />;
  if (data.total === 0) return <p className="text-sm text-muted-foreground">{t('noWorkflows')}</p>;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border/60">
        {data.items.map((flow) => (
          <li key={flow.id} className="flex items-center gap-3 py-2">
            {flow.lastRunStatus ? (
              <WorkflowStatus status={flow.lastRunStatus} />
            ) : (
              <span className="size-3.5" />
            )}
            <Link
              href={settingsPath(ws, flow.projectKey, 'workflows')}
              className="min-w-0 flex-1 rounded-md px-1 hover:bg-muted"
            >
              <span dir="auto" className="block truncate text-sm font-medium">
                {flow.name}
              </span>
              <span dir="auto" className="block truncate text-xs text-muted-foreground">
                {flow.projectName} � {triggerName(flow.trigger)}
                {' � '}
                {flow.lastRunAt
                  ? format.dateTime(new Date(flow.lastRunAt), { dateStyle: 'medium' })
                  : t('neverRun')}
              </span>
            </Link>
            <WorkflowFavoriteButton
              projectKey={flow.projectKey}
              workflowId={flow.id}
              isFavorite={flow.isFavorite}
            />
          </li>
        ))}
      </ul>
      <ListPager paging={paging} total={data.total} />
    </div>
  );
}
