import { useTranslations } from 'next-intl';
import type { ViewNames } from './createDatabaseView';
import type { ViewType } from './types';

// The names a new view, and any column it needs, start with.
export function useViewNames() {
  const t = useTranslations('pro.databases');
  return (type: ViewType): ViewNames => ({
    view: t(`viewTypes.${type}`),
    status: t('status'),
    date: t('date'),
    options: [t('todo'), t('doing'), t('done')],
  });
}
