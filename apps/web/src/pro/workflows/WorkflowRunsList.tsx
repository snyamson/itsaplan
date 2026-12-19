'use client';

import { useFormatter, useTranslations } from 'next-intl';
import ListPager from '@/components/common/ListPager';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { usePaging } from '@/hooks/usePaging';
import { useWorkflowTriggerName } from './useWorkflowTriggerName';
import WorkflowStatus from './WorkflowStatus';
import { useOverviewRuns, type WorkflowScope } from './overview.service';

// The newest runs of the workflows in a scope, with the project of each when it spans several.
export default function WorkflowRunsList({
  scope,
  showProject,
}: {
  scope: WorkflowScope;
  showProject: boolean;
}) {
  const t = useTranslations('pro.workflows');
  const format = useFormatter();
  const triggerName = useWorkflowTriggerName();
  const paging = usePaging();
  const { data } = useOverviewRuns(scope, paging.params);
  if (!data) return <ListSkeleton rows={4} rowClassName="h-12" />;
  if (data.total === 0) return <p className="text-sm text-muted-foreground">{t('noRuns')}</p>;
  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border/60">
        {data.items.map((run) => (
          <li key={run.id} className="flex items-center gap-3 py-2.5">
            <WorkflowStatus status={run.status} />
            <span className="min-w-0 flex-1">
              <span dir="auto" className="block truncate text-sm font-medium">
                {run.workflowName}
              </span>
              <span dir="auto" className="block truncate text-xs text-muted-foreground">
                {showProject && `${run.projectName} � `}
                {run.startedByName ?? triggerName(run.trigger)}
              </span>
            </span>
            <span className="text-xs text-muted-foreground">
              {format.dateTime(new Date(run.createdAt), {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </li>
        ))}
      </ul>
      <ListPager paging={paging} total={data.total} />
    </div>
  );
}
