'use client';

import { useTranslations } from 'next-intl';
import type { HomeAsideTab } from '@/utils/homeAsideTabs';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import HomeRequests from './HomeRequests';
import { useAcrossRequestsQuery } from './forms.service';
import { homeRequestsScope, HOME_REQUESTS_WINDOW } from './homeRequestsScope';

// The home page's column gets a tab of the requests waiting in its projects, once there are
// any to handle.
export default function useHomeAsideTabs(
  core: HomeAsideTab[],
  projectIds: number[] | null,
): HomeAsideTab[] {
  const t = useTranslations('pro.forms');
  const scope = homeRequestsScope(projectIds, useCurrentWorkspace()?.id);
  const waiting = useAcrossRequestsQuery(scope, 'waiting', HOME_REQUESTS_WINDOW).data?.total ?? 0;
  if (waiting === 0) return core;
  return [
    ...core,
    { id: 'requests', label: t('requests'), badge: waiting, link: null, Component: HomeRequests },
  ];
}
