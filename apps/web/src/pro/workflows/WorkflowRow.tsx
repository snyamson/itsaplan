'use client';

import { History, Pause, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/usePermissions';
import { useWorkflowTriggerName } from './useWorkflowTriggerName';
import WorkflowFavoriteButton from './WorkflowFavoriteButton';
import WorkflowRowMenu from './WorkflowRowMenu';
import type { Workflow } from './workflows.service';

export type WorkflowAction = 'run' | 'history' | 'toggle' | 'edit' | 'webhook' | 'delete';

export default function WorkflowRow({
  projectKey,
  workflow,
  agents,
  onAction,
}: {
  projectKey: string;
  workflow: Workflow;
  agents: ProjectAgent[];
  onAction: (action: WorkflowAction) => void;
}) {
  const t = useTranslations('pro.workflows');
  const schedules = useTranslations('settings.schedules');
  const preview = useTranslations('sections.previews.workflows');
  const triggerName = useWorkflowTriggerName();
  const { can } = usePermissions();
  const names = workflow.steps.map(
    (step) => agents.find((agent) => agent.id === step.agentId)?.name ?? '?',
  );
  const paused = workflow.status === 'paused';
  return (
    <li className="flex flex-wrap items-center gap-2 border-b py-3 last:border-b-0">
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-sm font-medium">
          {workflow.name}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {triggerName(workflow.trigger)}
          {paused && ` · ${schedules('statusPaused')}`}
          {' · '}
          <span dir="auto">{names.join(', ')}</span>
        </p>
      </div>
      <WorkflowFavoriteButton
        projectKey={projectKey}
        workflowId={workflow.id}
        isFavorite={workflow.isFavorite ?? false}
      />
      {can('agent_schedules', 'edit') && (
        <>
          <Button size="sm" variant="outline" onClick={() => onAction('run')}>
            <Play />
            {schedules('runNow')}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={paused ? t('resume') : t('pause')}
            onClick={() => onAction('toggle')}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
        </>
      )}
      <Button
        size="icon"
        variant="ghost"
        aria-label={preview('runs')}
        onClick={() => onAction('history')}
      >
        <History />
      </Button>
      <WorkflowRowMenu hasWebhook={workflow.trigger === 'webhook'} onAction={onAction} />
    </li>
  );
}
