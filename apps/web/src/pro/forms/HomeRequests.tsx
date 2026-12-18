'use client';

import { useState } from 'react';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import type { HomeAsideTabProps } from '@/utils/homeAsideTabs';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import RequestRow from './RequestRow';
import RequestSheet from './RequestSheet';
import { useAcrossRequestsQuery } from './forms.service';
import { homeRequestsScope, HOME_REQUESTS_WINDOW } from './homeRequestsScope';

// The requests waiting in the projects of the home page, newest first, each opening in place.
export default function HomeRequests({ projectIds }: HomeAsideTabProps) {
  const scope = homeRequestsScope(projectIds, useCurrentWorkspace()?.id);
  const { data } = useAcrossRequestsQuery(scope, 'waiting', HOME_REQUESTS_WINDOW);
  const [open, setOpen] = useState<{ projectKey: string; id: number } | null>(null);
  if (!data) return <ListSkeleton rows={4} rowClassName="h-14" />;
  return (
    <div className="flex flex-col">
      {data.items.map((request) => (
        <RequestRow
          key={request.id}
          request={request}
          onOpen={() => setOpen({ projectKey: request.projectKey, id: request.id })}
        />
      ))}
      {open && (
        <RequestSheet
          projectKey={open.projectKey}
          requestId={open.id}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
