'use client';

import { useTranslations } from 'next-intl';
import { usePriorityLabel } from '@/hooks/usePriorityLabel';
import { useSourceMarks } from '@/hooks/useSourceMark';
import { useMembersQuery } from '@/services/members.service';
import { useProjectQuery } from '@/services/projects.service';
import { PRIORITY_ORDER } from '@/utils/fieldOptions';
import { GIT_CONNECTION_PROVIDERS } from '@/utils/gitProviderConfig';
import ScheduleFilterChips from './ScheduleFilterChips';
import type { ScheduleFilter } from './scheduleForm';

// Every member of the project, agents included: the creator of an issue is any of them.
const EVERYONE = { page: 1, pageSize: 100, kind: 'all' as const };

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
  const marks = useSourceMarks();
  const members = useMembersQuery(projectKey, EVERYONE).data?.items;
  // Before it loads, every chosen label and type would look deleted.
  if (!project || !members) return null;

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
      <ScheduleFilterChips
        label={t('source')}
        options={[
          { value: 'none', label: t('madeHere') },
          ...['form', ...GIT_CONNECTION_PROVIDERS].map((value) => ({
            value,
            label: marks(value).label,
          })),
        ]}
        selected={filter.sources ?? []}
        onChange={(sources) => onChange({ ...filter, sources })}
      />
      <ScheduleFilterChips
        label={t('creator')}
        options={members.map((one) => ({ value: one.userId, label: one.name }))}
        selected={filter.creatorIds ?? []}
        onChange={(creatorIds) => onChange({ ...filter, creatorIds })}
      />
      <p className="text-xs text-muted-foreground">{t('filterHint')}</p>
    </fieldset>
  );
}
