'use client';

import { useState } from 'react';
import { KeySquare } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { API_URL } from '@/lib/api/core/client';
import { authBaseURL } from '@/lib/auth-client';

// Single sign-on by the address typed: the api finds the workspace provider for its
// domain and answers with the address to go to.
export default function SignInSso({ pending, email }: { pending: boolean; email?: string }) {
  const t = useTranslations('pro.sso');
  const tAuth = useTranslations('auth.login');
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState(email ?? '');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setProblem(null);
    try {
      const response = await fetch(`${authBaseURL(API_URL)}/sign-in/sso`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: address.trim(),
          // The invite screen passes its address and has to come back to itself.
          callbackURL: email ? window.location.href : `${window.location.origin}/`,
          errorCallbackURL: `${window.location.origin}/login`,
        }),
      });
      const body = (await response.json().catch(() => null)) as { url?: string } | null;
      if (!response.ok || !body?.url) {
        setProblem(t('notSetUp'));
        return;
      }
      window.location.assign(body.url);
    } catch {
      setProblem(t('notSetUp'));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(true)}>
        <KeySquare />
        {tAuth('withSso')}
      </Button>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          type="email"
          autoComplete="email"
          dir="ltr"
          aria-label={t('workEmail')}
          placeholder={t('workEmail')}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
        <Button type="button" disabled={pending || busy || !address.includes('@')} onClick={go}>
          {t('continue')}
        </Button>
      </div>
      {problem && <p className="text-xs text-destructive">{problem}</p>}
    </div>
  );
}
