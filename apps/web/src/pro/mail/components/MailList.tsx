import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { MailSummary } from '../services/mail.service';
import MailListItem from './MailListItem';

export default function MailList({
  items,
  loading,
  searching,
  selected,
  hasMore,
  onMore,
  onOpen,
}: {
  items: MailSummary[];
  loading: boolean;
  searching: boolean;
  selected: string | null;
  hasMore: boolean;
  onMore: () => void;
  onOpen: (message: MailSummary) => void;
}) {
  const t = useTranslations('pro.mail');
  if (loading) {
    return (
      <div className="space-y-2 p-3">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }
  if (!items.length) {
    return (
      <p className="p-6 text-center text-sm text-muted-foreground">
        {searching ? t('noResults') : t('empty')}
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y">
        {items.map((message) => (
          <MailListItem
            key={message.id}
            message={message}
            selected={message.threadId === selected}
            onOpen={onOpen}
          />
        ))}
      </ul>
      {hasMore && (
        <Button variant="ghost" className="m-2" onClick={onMore}>
          {t('loadMore')}
        </Button>
      )}
    </>
  );
}
