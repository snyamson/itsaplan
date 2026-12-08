'use client';

import { useTranslations } from 'next-intl';
import { usePriorityLabel } from '@/hooks/usePriorityLabel';
import { useProjectQuery } from '@/services/projects.service';
import { PRIORITY_ORDER } from '@/utils/fieldOptions';
import ScheduleFilterChips from './ScheduleFilterChips';
import type { ScheduleFilter } from './scheduleForm';

export default function ScheduleFilterFields({
  projectKey,
  filter,
  onChange,
}: {
  projectKey: string;
  filter: ScheduleFilter;
  onChange: (filter: ScheduleFilter) => void;
}) {
  const t = useTranslations('pro.schedules');
  const art = useTranslations('onboarding.art.schedules');
  const priorityLabel = usePriorityLabel();
  const { data: project } = useProjectQuery(projectKey);
  // Before it loads, every chosen label and type would look deleted.
  if (!project) return null;

  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{art('onlyFor')}</legend>
      <ScheduleFilterChips
        label={t('issueType')}
        options={project.issueTypes.map((one) => ({ value: one.id, label: one.name }))}
        selected={filter.typeIds ?? []}
        onChange={(typeIds) => onChange({ ...filter, typeIds })}
      />
      <ScheduleFilterChips
        label={t('priority')}
        options={PRIORITY_ORDER.map((value) => ({ value, label: priorityLabel(value) }))}
        selected={filter.priorities ?? []}
        onChange={(priorities) => onChange({ ...filter, priorities })}
      />
      <ScheduleFilterChips
        label={t('labels')}
        options={project.labels.map((one) => ({ value: one.id, label: one.name }))}
        selected={filter.labelIds ?? []}
        onChange={(labelIds) => onChange({ ...filter, labelIds })}
      />
      <p className="text-xs text-muted-foreground">{t('filterHint')}</p>
    </fieldset>
  );
}
