'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { runtimeEnv } from '@/utils/runtimeEnv';

// The studio's address for the instance owner, and null for everyone else: the website is
// the owner's own. Read after mount, so the first client render matches the server's.
export function useWebsiteStudio(): string | null {
  const { data: session } = useSession();
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(runtimeEnv().websiteStudioUrl ?? ''), []);
  return url && session?.user.role === 'god' ? url : null;
}
