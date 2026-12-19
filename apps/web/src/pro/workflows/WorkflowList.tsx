'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import { EmptyState } from '@/components/common/page/EmptyState';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Button } from '@/components/ui/button';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { aiAgentsPath } from '@/utils/paths';
import { useWorkflowActions } from './useWorkflowActions';
import WorkflowDialog from './WorkflowDialog';
import WorkflowDialogs from './WorkflowDialogs';
import WorkflowRow from './WorkflowRow';
import { useWorkflowsQuery } from './workflows.service';

export default function WorkflowList({
  projectKey,
  agents,
  creating,
  onCreated,
}: {
  projectKey: string;
  agents: ProjectAgent[] | undefined;
  creating: boolean;
  onCreated: () => void;
}) {
  const t = useTranslations('pro.workflows');
  const schedules = useTranslations('settings.schedules');
  const ws = useWorkspaceSlug();
  const workflows = useWorkflowsQuery(projectKey);
  const actions = useWorkflowActions(projectKey);

  if (workflows.isError) {
    return (
      <EmptyState title={t('loadFailed')} description={schedules('loadFailedHint')}>
        <Button size="sm" variant="outline" onClick={() => void workflows.refetch()}>
          {schedules('tryAgain')}
        </Button>
      </EmptyState>
    );
  }
  if (!workflows.data || !agents) return <ListSkeleton rows={3} rowClassName="h-12" />;
  if (agents.length === 0) {
    return (
      <EmptyState title={schedules('noAgents')} description={t('noAgentsHint')}>
        <Button size="sm" asChild>
          <Link href={aiAgentsPath(ws, projectKey)}>{schedules('createAgent')}</Link>
        </Button>
      </EmptyState>
    );
  }
  return (
    <>
      {workflows.data.length === 0 ? (
        <EmptyState title={t('empty')} description={t('emptyHint')} />
      ) : (
        <ul>
          {workflows.data.map((workflow) => (
            <WorkflowRow
              key={workflow.id}
              projectKey={projectKey}
              workflow={workflow}
              agents={agents}
              onAction={(action) => actions.act(action, workflow)}
            />
          ))}
        </ul>
      )}
      {creating && (
        <WorkflowDialog
          projectKey={projectKey}
          agents={agents}
          saving={actions.saving}
          onSave={(input) => actions.save(input, undefined, onCreated)}
          onClose={onCreated}
        />
      )}
      <WorkflowDialogs projectKey={projectKey} agents={agents} actions={actions} />
    </>
  );
}
