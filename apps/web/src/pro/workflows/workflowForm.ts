import { useState } from 'react';
import { parseScheduleInput } from '@/features/settings/utils/cronSchedule';
import { EVENT_TYPES, type ScheduleFilter } from '../schedules/scheduleForm';
import type { Workflow, WorkflowInput } from './workflows.service';

export const MAX_STEPS = 10;

export interface StepDraft {
  key: number;
  agentId: string;
  task: string;
  backTo?: number;
}

export const isReview = (step: StepDraft) => step.backTo !== undefined;

export const isEventTrigger = (trigger: string) =>
  (EVENT_TYPES as readonly string[]).includes(trigger);

// Taking a step out moves the later ones up, and a review that pointed at it points at
// the step now before the reviewer.
export function withoutStep(steps: StepDraft[], removed: number): StepDraft[] {
  return steps
    .filter((_, index) => index !== removed)
    .map((step, index) => {
      if (step.backTo === undefined) return step;
      const target = step.backTo > removed ? step.backTo - 1 : step.backTo;
      return { ...step, backTo: index === 0 ? undefined : Math.min(target, index - 1) };
    });
}

export function useWorkflowForm(initial: Workflow | undefined, agentId: number | undefined) {
  const blank = (key: number): StepDraft => ({ key, agentId: String(agentId ?? ''), task: '' });
  const [form, setForm] = useState(() => ({
    name: initial?.name ?? '',
    steps: initial
      ? initial.steps.map((step, key) => ({ ...step, key, agentId: String(step.agentId) }))
      : [blank(0)],
    trigger: initial?.trigger ?? 'manual',
    cron: initial?.cron ?? 'Every day at 9:00 AM',
    filter: (initial?.options ?? {}) as ScheduleFilter,
  }));
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  const addStep = () =>
    set({ steps: [...form.steps, blank(Math.max(...form.steps.map((step) => step.key)) + 1)] });

  const parsed = parseScheduleInput(form.cron);
  const name = form.name.trim();
  const valid =
    name.length > 0 &&
    form.steps.every((step) => Number(step.agentId) > 0 && step.task.trim().length > 0) &&
    form.steps.every((step) => step.backTo === undefined || !isReview(form.steps[step.backTo]!)) &&
    (form.trigger !== 'cron' || parsed.ok);

  function value(): WorkflowInput {
    const { trigger, filter } = form;
    let options: Record<string, unknown> = {};
    if (isEventTrigger(trigger)) options = { ...filter };
    else if (trigger === 'webhook' && filter.perDay) options = { perDay: filter.perDay };
    return {
      name,
      status: initial?.status ?? 'active',
      trigger,
      options,
      ...(trigger === 'cron' && parsed.ok ? { cron: parsed.cron } : {}),
      steps: form.steps.map((step) => ({
        agentId: Number(step.agentId),
        task: step.task.trim(),
        ...(step.backTo === undefined ? {} : { backTo: step.backTo }),
      })),
    };
  }

  return { form, set, addStep, valid, value };
}
