'use client';

import {
  CirclePlus,
  Clock,
  MessageSquare,
  SquareKanban,
  Tag,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { AgentScheduleType } from '@/lib/api/endpoints/agentSchedules';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsScheduleField } from '@/features/settings/components/schedules/SettingsScheduleField';
import { useScheduleTypeName } from '@/features/settings/hooks/useScheduleTypeName';
import { EVENT_TYPES } from './scheduleForm';

const ICONS: Record<(typeof EVENT_TYPES)[number], LucideIcon> = {
  'issue.created': CirclePlus,
  'issue.assigned': UserRound,
  'issue.label_added': Tag,
  'comment.created': MessageSquare,
};

export default function ScheduleTypeSelect({
  value,
  onChange,
}: {
  value: AgentScheduleType;
  onChange: (value: AgentScheduleType) => void;
}) {
  const t = useTranslations('settings.schedules');
  const typeName = useScheduleTypeName();
  return (
    <SettingsScheduleField htmlFor="schedule-type" label={t('type')}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="schedule-type" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="cron">
            <Clock />
            {t('types.cron')}
          </SelectItem>
          <SelectItem value="status">
            <SquareKanban />
            {t('types.status')}
          </SelectItem>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>{t('groups.issue')}</SelectLabel>
            {EVENT_TYPES.map((type) => {
              const Icon = ICONS[type];
              return (
                <SelectItem key={type} value={type}>
                  <Icon />
                  {typeName(type)}
                </SelectItem>
              );
            })}
          </SelectGroup>
        </SelectContent>
      </Select>
    </SettingsScheduleField>
  );
}
