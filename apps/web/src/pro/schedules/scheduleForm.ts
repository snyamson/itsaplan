import { useState } from 'react';
import type {
  AgentSchedule,
  AgentScheduleInput,
  AgentScheduleType,
} from '@/lib/api/endpoints/agentSchedules';
import { delaySecFromMinutes } from '@/utils/runDelay';
import { parseScheduleInput } from '@/features/settings/utils/cronSchedule';

export const EVENT_TYPES = [
  'issue.created',
  'issue.assigned',
  'issue.label_added',
  'comment.created',
] as const;

export interface ScheduleFilter {
  typeIds?: number[];
  labelIds?: number[];
  priorities?: string[];
  sources?: string[];
  creatorIds?: string[];
  perDay?: number;
}

export function useScheduleForm(
  initial: AgentSchedule | undefined,
  defaults: { agentId: number | undefined; columnId: number | undefined },
) {
  const [form, setForm] = useState({
    agentId: String(initial?.agentId ?? defaults.agentId ?? ''),
    name: initial?.name ?? '',
    type: (initial?.type ?? 'cron') as AgentScheduleType,
    prompt: initial?.prompt ?? '',
    cron: initial?.cron ?? 'Every day at 9:00 AM',
    columnId: String(initial?.columnId ?? defaults.columnId ?? ''),
    delayMin: String(Math.round((initial?.delaySec ?? 0) / 60)),
    filter: (initial?.options ?? {}) as ScheduleFilter,
  });
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const parsed = parseScheduleInput(form.cron);
  const isCron = form.type === 'cron';
  const prompt = form.prompt.trim();
  const name = form.name.trim();
  const valid =
    Number(form.agentId) > 0 &&
    name.length > 0 &&
    name.length <= 120 &&
    prompt.length <= 20_000 &&
    (!isCron || (prompt.length > 0 && form.cron.length <= 120 && parsed.ok)) &&
    (form.type !== 'status' || Number(form.columnId) > 0);

  function value(): AgentScheduleInput {
    const base = {
      agentId: Number(form.agentId),
      name,
      prompt,
      status: initial?.status ?? ('active' as const),
      ...(initial ? {} : { type: form.type }),
    };
    if (isCron) return parsed.ok ? { ...base, cron: parsed.cron } : base;
    return {
      ...base,
      ...(form.type === 'status' ? { columnId: Number(form.columnId) } : {}),
      delaySec: delaySecFromMinutes(form.delayMin),
      options: { ...form.filter },
    };
  }

  return { form, set, valid, value };
}
