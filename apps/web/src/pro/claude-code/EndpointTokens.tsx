'use client';

import { useState } from 'react';
import { Check, Copy, KeyRound, Trash } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { formatShortDate } from '@/utils/dates';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import Modal from '@/components/common/overlay/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@/components/ui/item';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useClaudeCodeEndpoint,
  useMakeEndpointToken,
  useRevokeEndpointToken,
  type EndpointToken,
  type TokenExpiry,
} from './claudeCode.service';

const EXPIRIES: TokenExpiry[] = ['1m', '3m', '6m', '1y', 'never'];

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The clipboard can be blocked on an insecure origin; the value stays selectable.
    }
  }
  return (
    <div className="flex items-center gap-2">
      <Input
        readOnly
        value={value}
        aria-label={label}
        className="font-mono text-xs"
        onFocus={(event) => event.currentTarget.select()}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="shrink-0"
        title={label}
        onClick={() => void copy()}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </Button>
    </div>
  );
}

// The token is kept in this dialog only: it is shown once, right after it is made.
function CreateDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('pro.claudeCode.endpoint');
  const tCommon = useTranslations('common');
  const make = useMakeEndpointToken();
  const [name, setName] = useState('');
  const [expiresIn, setExpiresIn] = useState<TokenExpiry>('6m');
  const [token, setToken] = useState<string | null>(null);
  const trimmed = name.trim();

  if (token !== null) {
    return (
      <Modal title={t('createdTitle')} onClose={onClose}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('tokenOnce')}</p>
          <CopyField value={token} label={t('token')} />
          <div className="flex justify-end">
            <Button onClick={onClose}>{tCommon('done')}</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={t('createTitle')} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!trimmed) return;
          make.mutate(
            { name: trimmed, expiresIn },
            { onSuccess: (made) => setToken(made.token), onError: (e) => toast.error(e.message) },
          );
        }}
      >
        <div className="space-y-1.5">
          <label htmlFor="cc-token-name" className="text-sm font-medium">
            {t('name')}
          </label>
          <Input
            id="cc-token-name"
            autoFocus
            maxLength={100}
            placeholder={t('namePlaceholder')}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cc-token-expiry" className="text-sm font-medium">
            {t('expiry')}
          </label>
          <Select value={expiresIn} onValueChange={(value) => setExpiresIn(value as TokenExpiry)}>
            <SelectTrigger id="cc-token-expiry">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXPIRIES.map((one) => (
                <SelectItem key={one} value={one}>
                  {t(`expiries.${one}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={make.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={!trimmed || make.isPending}>
            {t('create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function TokenRow({ token, onRevoke }: { token: EndpointToken; onRevoke: () => void }) {
  const t = useTranslations('pro.claudeCode.endpoint');
  const expired = token.expiresAt != null && new Date(token.expiresAt) <= new Date();
  return (
    <Item
      size="sm"
      className="rounded-none border-0 border-b border-border px-1 last:border-b-0 hover:bg-accent/50"
    >
      <ItemMedia>
        <KeyRound className="size-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{token.name}</ItemTitle>
        <ItemDescription>
          {t('madeOn', { date: formatShortDate(token.createdAt) })}
          {' · '}
          {token.expiresAt == null ? (
            t('never')
          ) : expired ? (
            <span className="text-destructive">
              {t('expiredOn', { date: formatShortDate(token.expiresAt) })}
            </span>
          ) : (
            t('expiresOn', { date: formatShortDate(token.expiresAt) })
          )}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground hover:text-destructive"
          title={t('revoke')}
          onClick={onRevoke}
        >
          <Trash className="size-4" />
        </Button>
      </ItemActions>
    </Item>
  );
}

// What another app needs to use the sign-in as an OpenAI-style provider: the address, the
// model names and a token for each app.
export default function EndpointTokens() {
  const t = useTranslations('pro.claudeCode.endpoint');
  const endpoint = useClaudeCodeEndpoint().data;
  const revoke = useRevokeEndpointToken();
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<EndpointToken | null>(null);
  if (!endpoint) return null;

  return (
    <div className="mt-6 max-w-xl space-y-3 border-t pt-4">
      <h2 className="text-sm font-medium">{t('title')}</h2>
      <p className="text-sm text-muted-foreground">{t('about')}</p>
      <div className="space-y-1">
        <p className="text-sm">{t('url')}</p>
        <CopyField value={endpoint.url} label={t('url')} />
      </div>
      <p className="text-sm text-muted-foreground">{t('models')}</p>
      <div className="flex items-center justify-between pt-2">
        <h3 className="text-sm font-medium">{t('tokens')}</h3>
        <Button type="button" size="sm" onClick={() => setCreating(true)}>
          {t('make')}
        </Button>
      </div>
      {endpoint.tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('noToken')}</p>
      ) : (
        <div>
          {endpoint.tokens.map((token) => (
            <TokenRow key={token.id} token={token} onRevoke={() => setRevoking(token)} />
          ))}
        </div>
      )}
      {creating ? <CreateDialog onClose={() => setCreating(false)} /> : null}
      {revoking ? (
        <ConfirmDialog
          title={t('revokeTitle')}
          confirmLabel={t('revoke')}
          onClose={() => setRevoking(null)}
          onConfirm={async () => {
            await revoke.mutateAsync(revoking.id);
            setRevoking(null);
          }}
        >
          <p className="text-sm">{t('revokeBody', { name: revoking.name })}</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
