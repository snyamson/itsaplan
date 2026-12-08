'use client';

import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import type { WorkflowActions } from './useWorkflowActions';
import WorkflowDialog from './WorkflowDialog';
import WorkflowRunDialog from './WorkflowRunDialog';
import WorkflowRunsSheet from './WorkflowRunsSheet';
import WorkflowWebhookDialog from './WorkflowWebhookDialog';

export default function WorkflowDialogs({
  projectKey,
  agents,
  actions,
}: {
  projectKey: string;
  agents: ProjectAgent[];
  actions: WorkflowActions;
}) {
  const t = useTranslations('pro.workflows');
  const tCommon = useTranslations('common');
  const { open, close, webhookUrl } = actions;
  const workflow = open?.workflow;
  return (
    <>
      {workflow && open.action === 'edit' && (
        <WorkflowDialog
          key={workflow.id}
          projectKey={projectKey}
          agents={agents}
          initial={workflow}
          saving={actions.saving}
          onSave={(input) => actions.save(input, workflow.id, close)}
          onClose={close}
        />
      )}
      {workflow && open.action === 'run' && (
        <WorkflowRunDialog projectKey={projectKey} workflow={workflow} onClose={close} />
      )}
      {workflow && open.action === 'history' && (
        <WorkflowRunsSheet projectKey={projectKey} workflow={workflow} onClose={close} />
      )}
      {workflow && open.action === 'delete' && (
        <ConfirmDialog
          title={workflow.name}
          confirmLabel={tCommon('delete')}
          onClose={close}
          onConfirm={async () => {
            await actions.remove.mutateAsync(workflow.id);
            close();
          }}
        >
          <p className="text-sm text-muted-foreground">{t('deleteMessage')}</p>
        </ConfirmDialog>
      )}
      {webhookUrl && <WorkflowWebhookDialog url={webhookUrl} onClose={actions.closeWebhook} />}
    </>
  );
}
