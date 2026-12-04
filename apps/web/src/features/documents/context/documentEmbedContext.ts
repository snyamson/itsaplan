'use client';

import { createContext } from 'react';

// Where a live block is shown. depth counts the live blocks around it, so one inside
// another is only named and pages that show each other end there.
export const DocumentEmbedContext = createContext<{
  projectKey: string | null;
  share: { token: string; pageIds: Set<number> } | null;
  depth: number;
}>({ projectKey: null, share: null, depth: 0 });
