import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlarmClock, BellRing, Clock, FolderPlus, ListFilter, Settings, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { MailFolder } from '../services/mail.service';
import { useMailFollowUps, useMailSnoozed } from '../services/mailExtras.service';
import { useMailScheduled } from '../services/mailCompose.service';
import { folderCount, folderKey, sortFolders } from '../utils/mailFolders';
import MailFolderForm from './MailFolderForm';

export type MailView = 'scheduled' | 'snoozed' | 'followUps' | 'rules' | 'settings';

export default function MailFolderMenu({
  folders,
  current,
  onFolder,
  onView,
}: {
  folders: MailFolder[];
  current: string;
  onFolder: (id: string) => void;
  onView: (view: MailView) => void;
}) {
  const t = useTranslations('pro.mail');
  const [adding, setAdding] = useState(false);
  const snoozed = useMailSnoozed().data?.length ?? 0;
  const followUps = useMailFollowUps().data?.length ?? 0;
  const scheduled = useMailScheduled().data?.length ?? 0;
  const row = (id: string) =>
    cn(
      'flex w-full shrink-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted',
      current === id && 'bg-muted font-medium',
    );
  return (
    <nav className="flex gap-1 overflow-x-auto p-2 md:w-48 md:shrink-0 md:flex-col md:overflow-y-auto md:border-e">
      {sortFolders(folders).map((folder) => {
        const key = folderKey(folder.role);
        return (
          <button
            key={folder.id}
            type="button"
            className={row(folder.id)}
            onClick={() => onFolder(folder.id)}
          >
            <span dir="auto" className="truncate">
              {key ? t(key) : folder.name}
            </span>
            {folderCount(folder) > 0 && (
              <span className="ms-auto text-xs text-muted-foreground">{folderCount(folder)}</span>
            )}
          </button>
        );
      })}
      <button type="button" className={row('starred')} onClick={() => onFolder('starred')}>
        <Star aria-hidden className="size-4" />
        {t('starred')}
      </button>
      <button type="button" className={row('snoozed')} onClick={() => onView('snoozed')}>
        <AlarmClock aria-hidden className="size-4" />
        {t('snoozed')}
        {snoozed > 0 && <span className="ms-auto text-xs text-muted-foreground">{snoozed}</span>}
      </button>
      <button type="button" className={row('followUps')} onClick={() => onView('followUps')}>
        <BellRing aria-hidden className="size-4" />
        {t('followUps')}
        {followUps > 0 && (
          <span className="ms-auto text-xs text-muted-foreground">{followUps}</span>
        )}
      </button>
      <button type="button" className={row('scheduled')} onClick={() => onView('scheduled')}>
        <Clock aria-hidden className="size-4" />
        {t('scheduled')}
        {scheduled > 0 && (
          <span className="ms-auto text-xs text-muted-foreground">{scheduled}</span>
        )}
      </button>
      <button type="button" className={row('rules')} onClick={() => onView('rules')}>
        <ListFilter aria-hidden className="size-4" />
        {t('rules')}
      </button>
      <button type="button" className={row('settings')} onClick={() => onView('settings')}>
        <Settings aria-hidden className="size-4" />
        {t('settings')}
      </button>
      {adding ? (
        <MailFolderForm onDone={() => setAdding(false)} />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 justify-start"
          onClick={() => setAdding(true)}
        >
          <FolderPlus aria-hidden />
          {t('newFolder')}
        </Button>
      )}
    </nav>
  );
}
