'use client';

import { createContext } from 'react';

// Where a database block is shown: in a project's page, or on a public page by its link.
export const DatabaseContext = createContext<{
  projectKey: string | null;
  documentId: number | null;
  shareToken: string | null;
}>({ projectKey: null, documentId: null, shareToken: null });
