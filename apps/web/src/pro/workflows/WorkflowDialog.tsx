'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import Modal from '@/components/common/overlay/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';
import WorkflowStepFields from './WorkflowStepFields';
import WorkflowTriggerFields from './WorkflowTriggerFields';
import { isReview, MAX_STEPS, useWorkflowForm, withoutStep } from './workflowForm';
import type { Workflow, WorkflowInput } from './workflows.service';

export default function WorkflowDialog({
  projectKey,
  agents,
  initial,
  saving,
  onSave,
  onClose,
}: {
  projectKey: string;
  agents: ProjectAgent[];
  initial?: Workflow;
  saving: boolean;
  onSave: (input: WorkflowInput) => void;
  onClose: () => void;
}) {
  const t = useTranslations('pro.workflows');
  const tCommon = useTranslations('common');
  const { form, set, addStep, valid, value } = useWorkflowForm(initial, agents[0]?.id);
  return (
    <Modal title={initial ? t('edit') : t('new')} scope={projectKey} onClose={onClose} wide>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onSave(value());
        }}
      >
        <SettingsScheduleField htmlFor="workflow-name" label={tCommon('name')}>
          <Input
            id="workflow-name"
            autoFocus
            required
            maxLength={120}
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </SettingsScheduleField>
        {form.steps.map((step, index) => (
          <WorkflowStepFields
            key={step.key}
            index={index}
            step={step}
            targets={form.steps.slice(0, index).flatMap((one, at) => (isReview(one) ? [] : [at]))}
            agents={agents}
            onChange={(next) =>
              set({ steps: form.steps.map((one) => (one.key === next.key ? next : one)) })
            }
            onRemove={
              form.steps.length > 1
                ? () => set({ steps: withoutStep(form.steps, index) })
                : undefined
            }
          />
        ))}
        {form.steps.length < MAX_STEPS && (
          <Button type="button" variant="outline" size="sm" onClick={addStep}>
            <Plus />
            {t('addStep')}
          </Button>
        )}
        <WorkflowTriggerFields
          projectKey={projectKey}
          trigger={form.trigger}
          cron={form.cron}
          filter={form.filter}
          onChange={set}
        />
        <div className="flex justify-end gap-2 border-t border-border/50 pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || saving}>
            {saving ? tCommon('saving') : tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
