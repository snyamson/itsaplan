import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { PenLine } from 'lucide-react';
import SearchInput from '@/components/common/SearchInput';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useMailMessages, type MailSummary } from '../services/mail.service';
import MailList from './MailList';

// The list of a folder, or of a search through the whole mailbox.
export default function MailBrowser({
  folderId,
  selected,
  hide,
  onWrite,
  onOpen,
}: {
  folderId: string;
  selected: string | null;
  // A phone shows one column at a time; writing takes the whole width.
  hide: 'none' | 'phone' | 'all';
  onWrite: () => void;
  onOpen: (message: MailSummary, searching: boolean) => void;
}) {
  const t = useTranslations('pro.mail');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed.trim()), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const messages = useMailMessages(folderId, search);

  return (
    <div
      className={cn(
        'min-h-0 flex-1 flex-col md:flex md:w-80 md:flex-none md:border-e lg:w-96',
        hide === 'all' ? 'hidden' : hide === 'phone' ? 'hidden md:flex' : 'flex',
      )}
    >
      <div className="flex items-center gap-2 p-2">
        <div className="flex-1">
          <SearchInput
            className="w-full"
            value={typed}
            onChange={setTyped}
            placeholder={t('search')}
          />
        </div>
        <Button size="sm" onClick={onWrite}>
          <PenLine aria-hidden />
          {t('write')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {messages.isError ? (
          <p className="p-4 text-sm text-destructive">{t('error')}</p>
        ) : (
          <MailList
            items={messages.data?.pages.flatMap((page) => page.items) ?? []}
            loading={messages.isPending}
            searching={!!search}
            selected={selected}
            hasMore={messages.hasNextPage}
            onMore={() => void messages.fetchNextPage()}
            onOpen={(message) => onOpen(message, !!search)}
          />
        )}
      </div>
    </div>
  );
}
