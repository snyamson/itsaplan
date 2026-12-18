'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import ListPager from '@/components/common/ListPager';
import SettingsCard from '@/components/common/page/SettingsCard';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Button } from '@/components/ui/button';
import { usePaging } from '@/hooks/usePaging';
import RequestRow from './RequestRow';
import RequestSheet from './RequestSheet';
import { useRequestsQuery, type RequestTab } from './forms.service';

const TABS: RequestTab[] = ['waiting', 'snoozed', 'in_progress', 'decided'];
const LABELS = {
  waiting: 'queued',
  snoozed: 'snoozed',
  in_progress: 'inProgress',
  decided: 'decided',
} as const;

export default function RequestQueue({ projectKey }: { projectKey: string }) {
  const t = useTranslations('pro.forms');
  const preview = useTranslations('sections.previews.forms');
  const paging = usePaging();
  const [tab, setTab] = useState<RequestTab>('waiting');
  const [open, setOpen] = useState<number | null>(null);
  const { data } = useRequestsQuery(projectKey, tab, paging.params);
  return (
    <div className="space-y-3">
      <div className="flex gap-1">
        {TABS.map((one) => (
          <Button
            key={one}
            size="sm"
            variant={tab === one ? 'secondary' : 'ghost'}
            aria-pressed={tab === one}
            onClick={() => {
              setTab(one);
              paging.reset();
            }}
          >
            {preview(`queueTabs.${LABELS[one]}`)}
          </Button>
        ))}
      </div>
      {!data && <ListSkeleton rows={3} rowClassName="h-14" />}
      {data?.total === 0 && <p className="text-sm text-muted-foreground">{t('noRequests')}</p>}
      {data && data.total > 0 && (
        <>
          <SettingsCard className="divide-y divide-border/60">
            {data.items.map((request) => (
              <RequestRow key={request.id} request={request} onOpen={() => setOpen(request.id)} />
            ))}
          </SettingsCard>
          <ListPager paging={paging} total={data.total} />
        </>
      )}
      {open !== null && (
        <RequestSheet projectKey={projectKey} requestId={open} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
