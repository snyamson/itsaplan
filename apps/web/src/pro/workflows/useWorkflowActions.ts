import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { WorkflowAction } from './WorkflowRow';
import {
  useDeleteWorkflow,
  useRenewWebhook,
  useSaveWorkflow,
  type Workflow,
  type WorkflowInput,
} from './workflows.service';

// What a row of the list can start, and the dialog it leaves open.
export function useWorkflowActions(projectKey: string) {
  const t = useTranslations('pro.workflows');
  const saveWorkflow = useSaveWorkflow(projectKey);
  const remove = useDeleteWorkflow(projectKey);
  const renew = useRenewWebhook(projectKey);
  const [open, setOpen] = useState<{ action: WorkflowAction; workflow: Workflow } | null>(null);
  const [webhookUrl, setWebhookUrl] = useState<string | null>(null);

  function save(input: WorkflowInput, id: number | undefined, done: () => void) {
    saveWorkflow.mutate(
      { id, input },
      {
        onSuccess: (saved) => {
          if (saved.webhookUrl) setWebhookUrl(saved.webhookUrl);
          done();
        },
      },
    );
  }

  function act(action: WorkflowAction, workflow: Workflow) {
    if (action === 'toggle') {
      const { name, steps, trigger, cron, options, status } = workflow;
      saveWorkflow.mutate({
        id: workflow.id,
        input: {
          name,
          steps,
          trigger,
          options,
          ...(cron ? { cron } : {}),
          status: status === 'active' ? 'paused' : 'active',
        },
      });
      return;
    }
    if (action === 'webhook') {
      renew.mutate(workflow.id, {
        onSuccess: (saved) => {
          toast.success(t('webhookReplaced'));
          setWebhookUrl(saved.webhookUrl ?? null);
        },
      });
      return;
    }
    setOpen({ action, workflow });
  }

  return {
    act,
    save,
    saving: saveWorkflow.isPending,
    remove,
    open,
    close: () => setOpen(null),
    webhookUrl,
    closeWebhook: () => setWebhookUrl(null),
  };
}

export type WorkflowActions = ReturnType<typeof useWorkflowActions>;
