'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import { Textarea } from '@/components/ui/textarea';
import { useRunWorkflow, type Workflow } from './workflows.service';

export default function WorkflowRunDialog({
  projectKey,
  workflow,
  onClose,
}: {
  projectKey: string;
  workflow: Workflow;
  onClose: () => void;
}) {
  const t = useTranslations('pro.workflows');
  const schedules = useTranslations('settings.schedules');
  const run = useRunWorkflow(projectKey);
  const [input, setInput] = useState('');
  return (
    <ConfirmDialog
      title={workflow.name}
      confirmLabel={schedules('runNow')}
      destructive={false}
      onClose={onClose}
      onConfirm={async () => {
        await run.mutateAsync({ id: workflow.id, input });
        toast.success(t('started'));
        onClose();
      }}
    >
      <Textarea
        dir="auto"
        maxLength={10_000}
        aria-label={t('input')}
        placeholder={t('input')}
        value={input}
        onChange={(event) => setInput(event.target.value)}
        className="min-h-24 resize-y"
      />
    </ConfirmDialog>
  );
}
