import { useTranslations } from 'next-intl';
import { useScheduleTypeName } from '@/features/settings/hooks/useScheduleTypeName';

export function useWorkflowTriggerName() {
  const t = useTranslations('pro.workflows');
  const schedules = useTranslations('settings.schedules');
  const eventName = useScheduleTypeName();
  return (trigger: string) => {
    if (trigger === 'manual') return t('manual');
    if (trigger === 'webhook') return t('webhookTrigger');
    if (trigger === 'cron') return schedules('types.cron');
    return eventName(trigger);
  };
}
