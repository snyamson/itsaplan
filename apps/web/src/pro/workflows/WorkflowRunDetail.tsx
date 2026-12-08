'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/hooks/usePermissions';
import WorkflowRunStep from './WorkflowRunStep';
import { useCancelWorkflowRun, useWorkflowRunQuery } from './workflows.service';

export default function WorkflowRunDetail({
  projectKey,
  runId,
}: {
  projectKey: string;
  runId: number;
}) {
  const t = useTranslations('pro.workflows');
  const { can } = usePermissions();
  const { data } = useWorkflowRunQuery(projectKey, runId);
  const cancel = useCancelWorkflowRun(projectKey);
  if (!data) return <Skeleton className="h-16 w-full" />;
  return (
    <div className="space-y-1 ps-2 pb-3">
      {data.error && (
        <p dir="auto" className="text-xs text-destructive">
          {data.error}
        </p>
      )}
      {data.steps.map((step) => (
        <WorkflowRunStep key={step.id} step={step} />
      ))}
      {data.status === 'running' && can('agent_schedules', 'edit') && (
        <Button
          size="sm"
          variant="outline"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(runId)}
        >
          {t('cancelRun')}
        </Button>
      )}
    </div>
  );
}
