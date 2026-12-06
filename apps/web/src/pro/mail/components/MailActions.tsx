import { useTranslations } from 'next-intl';
import { Archive, Mail, ShieldAlert, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MailAction, MailFolder } from '../services/mail.service';
import { folderKey, sortFolders } from '../utils/mailFolders';
import MailConfirmButton from './MailConfirmButton';
import MailSnooze from './MailSnooze';

export default function MailActions({
  folders,
  folder,
  starred,
  disabled,
  onAction,
  onSnooze,
}: {
  folders: MailFolder[];
  folder: MailFolder | undefined;
  starred: boolean;
  disabled: boolean;
  onAction: (action: MailAction, folder?: string) => void;
  onSnooze: (until: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const icon = (label: string, Icon: typeof Archive, action: MailAction) => (
    <Button
      size="icon"
      variant="ghost"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onAction(action)}
    >
      <Icon className={action === 'unstar' ? 'fill-current' : undefined} />
    </Button>
  );
  const targets = sortFolders(folders).filter(
    ({ id, role }) => id !== folder?.id && role !== 'drafts' && role !== 'sent',
  );
  return (
    <div className="flex flex-wrap items-center gap-1">
      {folder?.role !== 'archive' && icon(t('archive'), Archive, 'archive')}
      {folder?.role === 'trash' ? (
        <MailConfirmButton confirm={t('confirmDelete')} onConfirm={() => onAction('delete')}>
          {t('deleteForever')}
        </MailConfirmButton>
      ) : (
        icon(t('delete'), Trash2, 'trash')
      )}
      {folder?.role === 'junk'
        ? icon(t('notJunk'), ShieldCheck, 'inbox')
        : icon(t('markJunk'), ShieldAlert, 'junk')}
      {icon(starred ? t('unstar') : t('star'), Star, starred ? 'unstar' : 'star')}
      {icon(t('markUnread'), Mail, 'unread')}
      {folder?.role === 'inbox' && <MailSnooze disabled={disabled} onSnooze={onSnooze} />}
      <select
        aria-label={t('move')}
        value=""
        disabled={disabled}
        onChange={(event) => onAction('move', event.target.value)}
        className="h-9 rounded-md border bg-background px-2 text-sm"
      >
        <option value="" disabled>
          {t('move')}
        </option>
        {targets.map((target) => {
          const key = folderKey(target.role);
          return (
            <option key={target.id} value={target.id}>
              {key ? t(key) : target.name}
            </option>
          );
        })}
      </select>
    </div>
  );
}
