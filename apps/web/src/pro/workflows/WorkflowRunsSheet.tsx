'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ListPager from '@/components/common/ListPager';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { usePaging } from '@/hooks/usePaging';
import WorkflowRunRow from './WorkflowRunRow';
import { useWorkflowRunsQuery, type Workflow } from './workflows.service';

export default function WorkflowRunsSheet({
  projectKey,
  workflow,
  onClose,
}: {
  projectKey: string;
  workflow: Workflow;
  onClose: () => void;
}) {
  const preview = useTranslations('sections.previews.workflows');
  const schedules = useTranslations('settings.schedules');
  const paging = usePaging();
  const [open, setOpen] = useState<number | null>(null);
  const { data } = useWorkflowRunsQuery(projectKey, workflow.id, paging.params);
  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            {preview('runs')} · <span dir="auto">{workflow.name}</span>
          </SheetTitle>
        </SheetHeader>
        <div className="space-y-1 px-4 pb-4">
          {!data && <Skeleton className="h-24 w-full" />}
          {data?.total === 0 && (
            <p className="text-sm text-muted-foreground">{schedules('noRuns')}</p>
          )}
          {data?.items.map((run) => (
            <WorkflowRunRow
              key={run.id}
              projectKey={projectKey}
              run={run}
              open={open === run.id}
              onToggle={() => setOpen(open === run.id ? null : run.id)}
            />
          ))}
          {data && data.total > 0 && <ListPager paging={paging} total={data.total} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}
