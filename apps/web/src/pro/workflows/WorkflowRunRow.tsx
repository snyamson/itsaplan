'use client';

import { useFormatter } from 'next-intl';
import { useWorkflowTriggerName } from './useWorkflowTriggerName';
import WorkflowRunDetail from './WorkflowRunDetail';
import WorkflowStatus from './WorkflowStatus';
import type { WorkflowRun } from './workflows.service';

export default function WorkflowRunRow({
  projectKey,
  run,
  open,
  onToggle,
}: {
  projectKey: string;
  run: WorkflowRun;
  open: boolean;
  onToggle: () => void;
}) {
  const format = useFormatter();
  const triggerName = useWorkflowTriggerName();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
      >
        <WorkflowStatus status={run.status} />
        <span dir="auto" className="min-w-0 flex-1 truncate text-start">
          {run.startedByName ?? triggerName(run.trigger)}
        </span>
        <span className="text-xs text-muted-foreground">
          {format.dateTime(new Date(run.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
        </span>
      </button>
      {open && <WorkflowRunDetail projectKey={projectKey} runId={run.id} />}
    </div>
  );
}
