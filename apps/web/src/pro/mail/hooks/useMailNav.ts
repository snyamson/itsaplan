'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { useMailFolders, useMailStatus } from '../services/mail.service';
import { mailNav } from '../utils/mailNav';

// Null on the first render, so it matches the server's.
export function useMailNav(): { unread: number } | null {
  const { data: session } = useSession();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const role = mounted ? session?.user?.role : undefined;
  const status = useMailStatus(role === 'god');
  const linked = !!status.data?.configured && !!status.data.linked && status.data.reachable;
  const folders = useMailFolders(role === 'god' && linked);
  return mailNav(role, status.data?.configured, folders.data?.folders);
}
