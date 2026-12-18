'use client';

import { type ReactNode, useCallback } from 'react';
import { ApiError } from '@/lib/api/core/client';
import { getGuestRev } from '@/lib/api/endpoints/guests';
import { SyncProvider } from '@/context/syncContext';

// How often a page opened through a link reads its change marker.
const POLL_MS = 3000;

// The revision engine for a page opened through its link: the markers come from the link's
// own route, which needs no session. A link that was stopped reads as "gone", which is a
// change like any other, so the page finds out it is no longer available.
export default function DocumentGuestSync({
  token,
  children,
}: {
  token: string;
  children: ReactNode;
}) {
  const fetchRevs = useCallback(
    async (scopes: string[]) => {
      const entries = await Promise.all(
        scopes.map(async (scope) => {
          const id = Number(scope.split(':')[1]);
          try {
            return [scope, await getGuestRev(token, id)] as const;
          } catch (error) {
            if (error instanceof ApiError && error.status === 404) return [scope, 'gone'] as const;
            throw error;
          }
        }),
      );
      return { revs: Object.fromEntries(entries) };
    },
    [token],
  );
  return (
    <SyncProvider fetchRevs={fetchRevs} pollMs={POLL_MS}>
      {children}
    </SyncProvider>
  );
}
