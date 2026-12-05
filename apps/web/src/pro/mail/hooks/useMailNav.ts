'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { useMailStatus } from '../services/mail.service';

// Whether Mail is in the sidebar: the instance owner, on a server where it is set up.
// False on the first render, so it matches the server's.
export function useMailNav(): boolean {
  const { data: session } = useSession();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const owner = mounted && session?.user?.role === 'god';
  const status = useMailStatus(owner);
  return owner && !!status.data?.configured;
}
