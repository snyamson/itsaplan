'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import GodSectionPage from '@/features/god/components/GodSectionPage';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useCancelClaudeCodeLogin,
  useClaudeCodeSignInWatch,
  useClaudeCodeStatus,
  useDisconnectClaudeCode,
  useStartClaudeCodeLogin,
  useSubmitClaudeCodeCode,
} from './claudeCode.service';
import EndpointTokens from './EndpointTokens';

function SignIn({ onDone }: { onDone: () => void }) {
  const t = useTranslations('pro.claudeCode');
  const [url, setUrl] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const start = useStartClaudeCodeLogin();
  const submit = useSubmitClaudeCodeCode();
  const cancel = useCancelClaudeCodeLogin();
  const queryClient = useQueryClient();
  const signingIn = useClaudeCodeSignInWatch(url != null).data?.signingIn;
  const finished = useRef(onDone);
  finished.current = onDone;
  useEffect(() => {
    if (signingIn !== false) return;
    void queryClient.invalidateQueries({ queryKey: ['claude-code'] });
    finished.current();
  }, [signingIn, queryClient]);
  const fail = (error: Error) => toast.error(error.message);

  if (!url) {
    return (
      <Button
        type="button"
        disabled={start.isPending}
        onClick={() => start.mutate(undefined, { onSuccess: (r) => setUrl(r.url), onError: fail })}
      >
        {t('connect')}
      </Button>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm">
        <a className="text-primary underline" href={url} target="_blank" rel="noreferrer">
          {t('openSignIn')}
        </a>{' '}
        {t('thenPaste')}
      </p>
      <div className="flex max-w-xl gap-2">
        <Input
          autoFocus
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder={t('code')}
          aria-label={t('code')}
        />
        <Button
          type="button"
          disabled={!code.trim() || submit.isPending}
          onClick={() =>
            submit.mutate(code, {
              onSuccess: () => {
                toast.success(t('connected'));
                onDone();
              },
              onError: fail,
            })
          }
        >
          {t('submit')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            cancel.mutate();
            onDone();
          }}
        >
          {t('cancel')}
        </Button>
      </div>
    </div>
  );
}

export default function ClaudeCodePage() {
  const t = useTranslations('pro.claudeCode');
  const status = useClaudeCodeStatus();
  const disconnect = useDisconnectClaudeCode();
  const [signingIn, setSigningIn] = useState(false);
  const data = status.data;

  return (
    <GodSectionPage slug="claude-code">
      {!data ? (
        <ListSkeleton rows={2} rowClassName="h-8" />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('about')}</p>
          {data.connected ? (
            <p className="text-sm">
              {t('signedInAs', { email: data.email ?? '' })}
              {data.expiresAt ? (
                <span className="text-muted-foreground">
                  {' '}
                  · {t('expires', { date: new Date(data.expiresAt).toLocaleDateString() })}
                </span>
              ) : null}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{t('notConnected')}</p>
          )}
          {signingIn ? (
            <SignIn onDone={() => setSigningIn(false)} />
          ) : (
            <div className="flex gap-2">
              <Button
                type="button"
                variant={data.connected ? 'outline' : 'default'}
                onClick={() => setSigningIn(true)}
              >
                {data.connected ? t('reconnect') : t('startConnect')}
              </Button>
              {data.connected ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={disconnect.isPending}
                  onClick={() => disconnect.mutate()}
                >
                  {t('disconnect')}
                </Button>
              ) : null}
            </div>
          )}
        </div>
      )}
      <EndpointTokens />
    </GodSectionPage>
  );
}
