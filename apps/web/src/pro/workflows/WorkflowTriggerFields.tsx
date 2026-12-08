'use client';

import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';
import { SettingsScheduleInput } from '@/features/settings/components/schedules/SettingsScheduleInput';
import ScheduleFilterFields from '../schedules/ScheduleFilterFields';
import { EVENT_TYPES, type ScheduleFilter } from '../schedules/scheduleForm';
import { useWorkflowTriggerName } from './useWorkflowTriggerName';
import { isEventTrigger } from './workflowForm';

const TRIGGERS = ['manual', 'cron', ...EVENT_TYPES, 'webhook'];

export default function WorkflowTriggerFields({
  projectKey,
  trigger,
  cron,
  filter,
  onChange,
}: {
  projectKey: string;
  trigger: string;
  cron: string;
  filter: ScheduleFilter;
  onChange: (patch: { trigger?: string; cron?: string; filter?: ScheduleFilter }) => void;
}) {
  const t = useTranslations('pro.workflows');
  const pro = useTranslations('pro.schedules');
  const schedules = useTranslations('settings.schedules');
  const triggerName = useWorkflowTriggerName();
  const setPerDay = (value: string) =>
    onChange({ filter: { ...filter, perDay: value ? Number(value) : undefined } });
  return (
    <div className="space-y-4 border-t border-border/50 pt-4">
      <SettingsScheduleField htmlFor="workflow-trigger" label={schedules('type')}>
        <Select value={trigger} onValueChange={(next) => onChange({ trigger: next, filter: {} })}>
          <SelectTrigger id="workflow-trigger" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TRIGGERS.map((one) => (
              <SelectItem key={one} value={one}>
                {triggerName(one)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {trigger === 'webhook' && (
          <p className="text-xs text-muted-foreground">{t('webhookExplain')}</p>
        )}
      </SettingsScheduleField>
      {trigger === 'cron' && (
        <SettingsScheduleField htmlFor="workflow-cron" label={schedules('scheduleUtc')}>
          <SettingsScheduleInput
            id="workflow-cron"
            value={cron}
            onChange={(next) => onChange({ cron: next })}
          />
        </SettingsScheduleField>
      )}
      {(trigger === 'webhook' || isEventTrigger(trigger)) && (
        <SettingsScheduleField htmlFor="workflow-per-day" label={pro('perDay')}>
          <Input
            id="workflow-per-day"
            type="number"
            min="1"
            max="500"
            placeholder="20"
            value={filter.perDay ?? ''}
            onChange={(event) => setPerDay(event.target.value)}
          />
        </SettingsScheduleField>
      )}
      {isEventTrigger(trigger) && (
        <ScheduleFilterFields
          projectKey={projectKey}
          filter={filter}
          onChange={(next) => onChange({ filter: next })}
        />
      )}
    </div>
  );
}
