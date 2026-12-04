'use client';

import { createContext } from 'react';

export const DatabaseContext = createContext<{
  projectKey: string | null;
  documentId: number | null;
  shareToken: string | null;
}>({ projectKey: null, documentId: null, shareToken: null });
