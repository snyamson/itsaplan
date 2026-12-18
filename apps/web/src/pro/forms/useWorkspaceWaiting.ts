'use client';

import { useWorkspacesQuery } from '@/services/workspaces.service';
import { useAcrossRequestsQuery } from './forms.service';

const COUNT = { page: 1, pageSize: 1 };

// The requests waiting in a workspace, to count beside its unread notifications.
export default function useWorkspaceWaiting(slug: string | null): number {
  const workspaceId = useWorkspacesQuery().data?.find((one) => one.slug === slug)?.id;
  const scope = workspaceId ? { workspaceId } : null;
  return useAcrossRequestsQuery(scope, 'waiting', COUNT).data?.total ?? 0;
}
