'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import type { Column } from '@/lib/api/endpoints/columns';
import type { AgentSchedule, AgentScheduleInput } from '@/lib/api/endpoints/agentSchedules';
import Modal from '@/components/common/overlay/Modal';
import { Button } from '@/components/ui/button';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';
import { SettingsScheduleInput } from '@/features/settings/components/schedules/SettingsScheduleInput';
import { SettingsScheduleStatusFields } from '@/features/settings/components/schedules/SettingsScheduleStatusFields';
import { SettingsScheduleTaskField } from '@/features/settings/components/schedules/SettingsScheduleTaskField';
import ScheduleAgentFields from './ScheduleAgentFields';
import ScheduleEventFields from './ScheduleEventFields';
import ScheduleFilterFields from './ScheduleFilterFields';
import ScheduleTypeSelect from './ScheduleTypeSelect';
import { useScheduleForm } from './scheduleForm';

export default function ScheduleDialog({
  projectKey,
  scope,
  notice,
  agents,
  columns,
  initial,
  saving,
  onSave,
  onClose,
}: {
  projectKey: string;
  scope?: ReactNode;
  notice?: ReactNode;
  agents: ProjectAgent[];
  columns: Column[];
  initial?: AgentSchedule;
  saving: boolean;
  onSave: (value: AgentScheduleInput) => Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations('settings.schedules');
  const tCommon = useTranslations('common');
  const { form, set, valid, value } = useScheduleForm(initial, {
    agentId: agents[0]?.id,
    columnId: columns[0]?.id,
  });
  const isCron = form.type === 'cron';
  const isStatus = form.type === 'status';
  const actionLabel = initial ? t('save') : t('create');
  const pendingLabel = initial ? tCommon('saving') : t('creating');

  return (
    <Modal
      title={initial ? t('editTitle') : t('newTitle')}
      description={t('dialogDescription')}
      scope={scope ?? projectKey}
      onClose={onClose}
      wide
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) void onSave(value());
        }}
      >
        {notice}
        <ScheduleAgentFields
          agents={agents}
          name={form.name}
          onNameChange={(name) => set({ name })}
          agentId={form.agentId}
          onAgentChange={(agentId) => set({ agentId })}
        />
        {!initial && (
          <ScheduleTypeSelect value={form.type} onChange={(type) => set({ type, filter: {} })} />
        )}
        <SettingsScheduleTaskField
          optional={!isCron}
          value={form.prompt}
          onChange={(prompt) => set({ prompt })}
        />
        <div className="space-y-4 border-t border-border/50 pt-4">
          {isCron && (
            <SettingsScheduleField htmlFor="schedule-input" label={t('scheduleUtc')}>
              <SettingsScheduleInput
                id="schedule-input"
                value={form.cron}
                onChange={(cron) => set({ cron })}
              />
            </SettingsScheduleField>
          )}
          {isStatus && (
            <SettingsScheduleStatusFields
              columns={columns}
              columnId={form.columnId}
              onColumnChange={(columnId) => set({ columnId })}
              delayMin={form.delayMin}
              onDelayChange={(delayMin) => set({ delayMin })}
            />
          )}
          {!isCron && !isStatus && (
            <ScheduleEventFields
              delayMin={form.delayMin}
              onDelayChange={(delayMin) => set({ delayMin })}
              perDay={form.filter.perDay}
              onPerDayChange={(perDay) => set({ filter: { ...form.filter, perDay } })}
            />
          )}
          {!isCron && (
            <ScheduleFilterFields
              projectKey={projectKey}
              filter={form.filter}
              onChange={(filter) => set({ filter })}
            />
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border/50 pt-4">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!valid || saving}>
            {saving ? pendingLabel : actionLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
