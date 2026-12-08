'use client';

import { useTranslations } from 'next-intl';
import type { ProjectAgent } from '@/lib/api/endpoints/agents';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';
import { SettingsScheduleRunnerHint } from '@/features/settings/components/schedules/SettingsScheduleRunnerHint';

export default function ScheduleAgentFields({
  agents,
  name,
  onNameChange,
  agentId,
  onAgentChange,
}: {
  agents: ProjectAgent[];
  name: string;
  onNameChange: (value: string) => void;
  agentId: string;
  onAgentChange: (value: string) => void;
}) {
  const t = useTranslations('settings.schedules');
  const tCommon = useTranslations('common');
  const tAgents = useTranslations('teams.agents');
  const selected = agents.find((agent) => String(agent.id) === agentId);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SettingsScheduleField htmlFor="schedule-name" label={tCommon('name')}>
          <Input
            id="schedule-name"
            autoFocus
            required
            maxLength={120}
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            placeholder={t('namePlaceholder')}
          />
        </SettingsScheduleField>
        <SettingsScheduleField htmlFor="schedule-agent" label={t('agent')}>
          <Select value={agentId} onValueChange={onAgentChange}>
            <SelectTrigger id="schedule-agent" className="w-full" aria-required="true">
              <SelectValue placeholder={t('selectAgent')} />
            </SelectTrigger>
            <SelectContent>
              {agents.map((agent) => (
                <SelectItem key={agent.id} value={String(agent.id)}>
                  {agent.name}
                  <span className="text-xs text-muted-foreground">
                    {tAgents(`kindLabel.${agent.kind}`)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsScheduleField>
      </div>
      {selected?.kind === 'external' && <SettingsScheduleRunnerHint agentId={selected.id} />}
    </>
  );
}
