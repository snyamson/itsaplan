'use client';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import WorkflowReviewField from './WorkflowReviewField';
import type { StepDraft } from './workflowForm';

export default function WorkflowStepFields({
  index,
  step,
  targets,
  agents,
  onChange,
  onRemove,
}: {
  index: number;
  step: StepDraft;
  targets: number[];
  agents: ProjectAgent[];
  onChange: (step: StepDraft) => void;
  onRemove?: () => void;
}) {
  const t = useTranslations('pro.workflows');
  const schedules = useTranslations('settings.schedules');
  const preview = useTranslations('sections.previews.workflows');
  const title = t('step', { number: index + 1 });
  return (
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend className="px-1 text-sm font-medium">{title}</legend>
      <div className="flex items-center gap-2">
        <Select value={step.agentId} onValueChange={(agentId) => onChange({ ...step, agentId })}>
          <SelectTrigger className="w-full" aria-label={`${title}: ${schedules('agent')}`}>
            <SelectValue placeholder={schedules('selectAgent')} />
          </SelectTrigger>
          <SelectContent>
            {agents.map((agent) => (
              <SelectItem key={agent.id} value={String(agent.id)}>
                {agent.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {onRemove && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t('removeStep', { number: index + 1 })}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      <Textarea
        dir="auto"
        required
        maxLength={4000}
        aria-label={`${title}: ${preview('task')}`}
        placeholder={preview('task')}
        value={step.task}
        onChange={(event) => onChange({ ...step, task: event.target.value })}
        className="min-h-16 resize-y"
      />
      {index > 0 && (
        <WorkflowReviewField
          targets={targets}
          backTo={step.backTo}
          onChange={(backTo) => onChange({ ...step, backTo })}
        />
      )}
    </fieldset>
  );
}
