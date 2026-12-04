'use client';

import { useState } from 'react';
import { Lock, Plus, Settings, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useVault } from './vaultContext';
import { hostOf, searchItems, visibleItems, type Filter, type ItemKind } from './vaultItems';

const FILTERS: Filter[] = ['all', 'favourites', 'logins', 'notes', 'totp'];

export default function VaultList({
  onOpen,
  onNew,
  onSettings,
}: {
  onOpen: (id: string) => void;
  onNew: (kind: ItemKind) => void;
  onSettings: () => void;
}) {
  const t = useTranslations('pro.vault');
  const { store } = useVault();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const all = visibleItems(store.contents);
  const shown = searchItems(all, query, filter);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="max-w-xs"
          value={query}
          autoComplete="off"
          aria-label={t('search')}
          placeholder={t('search')}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="ms-auto flex flex-wrap gap-1">
          <Button type="button" onClick={() => onNew('login')}>
            <Plus />
            {t('newLogin')}
          </Button>
          <Button type="button" variant="outline" onClick={() => onNew('note')}>
            <Plus />
            {t('newNote')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('settings')}
            onClick={onSettings}
          >
            <Settings />
          </Button>
          <Button type="button" variant="ghost" onClick={() => store.lock()}>
            <Lock />
            {t('lock')}
          </Button>
        </div>
      </div>
      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList variant="line">
          {FILTERS.map((name) => (
            <TabsTrigger key={name} value={name}>
              {t(`filters.${name}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {shown.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">
          {t(all.length === 0 ? 'empty' : 'noMatch')}
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {shown.map((item) => (
            <button
              key={item.id}
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => onOpen(item.id)}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium" dir="auto">
                  {item.title || t('untitled')}
                </span>
                <span className="block truncate text-xs text-muted-foreground" dir="auto">
                  {item.username || (item.urls[0] ? hostOf(item.urls[0]) : '')}
                </span>
              </span>
              {item.favourite && (
                <Star className="size-3.5 fill-current" aria-label={t('favourite')} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
