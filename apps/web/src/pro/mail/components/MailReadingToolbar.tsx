import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  AlarmClock,
  Archive,
  ArrowLeft,
  Forward,
  FolderInput,
  Mail,
  Reply,
  ReplyAll,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import type { MailAction, MailFolder } from '../services/mail.service';
import type { ReplyKind } from '../utils/mailReply';
import { folderKey, sortFolders } from '../utils/mailFolders';
import { snoozeTimes } from '../utils/mailSnoozeTimes';
import MailConfirmButton from './MailConfirmButton';
import MailMenu from './MailMenu';
import MailMenuItem from './MailMenuItem';
import MailSnoozeForm from './MailSnoozeForm';
import MailToolbarButton from './MailToolbarButton';

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-border" />;

// What can be done with the open conversation, in groups: file it, answer it, set it aside.
export default function MailReadingToolbar({
  folders,
  folder,
  starred,
  canReply,
  disabled,
  onBack,
  onAction,
  onSnooze,
  onReply,
}: {
  folders: MailFolder[];
  // Undefined when the conversation was found by a search.
  folder: MailFolder | undefined;
  starred: boolean;
  canReply: boolean;
  disabled: boolean;
  onBack: () => void;
  onAction: (action: MailAction, folder?: string) => void;
  onSnooze: (until: string) => void;
  onReply: (kind: ReplyKind) => void;
}) {
  const t = useTranslations('pro.mail');
  const [picking, setPicking] = useState(false);
  const act = (label: string, action: MailAction, icon: React.ReactNode) => (
    <MailToolbarButton label={label} disabled={disabled} onClick={() => onAction(action)}>
      {icon}
    </MailToolbarButton>
  );
  const targets = sortFolders(folders).filter(
    ({ id, role }) => id !== folder?.id && role !== 'drafts' && role !== 'sent',
  );
  const later = (key: 'later' | 'tomorrow' | 'week') =>
    onSnooze(snoozeTimes(new Date())[key].toISOString());

  return (
    <div className="shrink-0 border-b">
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-1.5">
        <MailToolbarButton
          label={t('back')}
          disabled={false}
          onClick={onBack}
          className="md:hidden"
        >
          <ArrowLeft className="rtl:rotate-180" />
        </MailToolbarButton>
        {folder?.role !== 'archive' && act(t('archive'), 'archive', <Archive />)}
        {folder?.role === 'junk'
          ? act(t('notJunk'), 'inbox', <ShieldCheck />)
          : act(t('markJunk'), 'junk', <ShieldAlert />)}
        {folder?.role === 'trash' ? (
          <MailConfirmButton confirm={t('confirmDelete')} onConfirm={() => onAction('delete')}>
            {t('deleteForever')}
          </MailConfirmButton>
        ) : (
          act(t('delete'), 'trash', <Trash2 />)
        )}
        {canReply && (
          <>
            <Divider />
            <MailToolbarButton
              label={t('reply')}
              disabled={disabled}
              onClick={() => onReply('reply')}
            >
              <Reply className="rtl:-scale-x-100" />
            </MailToolbarButton>
            <MailToolbarButton
              label={t('replyAll')}
              disabled={disabled}
              onClick={() => onReply('replyAll')}
            >
              <ReplyAll className="rtl:-scale-x-100" />
            </MailToolbarButton>
            <MailToolbarButton
              label={t('forward')}
              disabled={disabled}
              onClick={() => onReply('forward')}
            >
              <Forward className="rtl:-scale-x-100" />
            </MailToolbarButton>
          </>
        )}
        <Divider />
        {folder?.role === 'inbox' && (
          <MailMenu label={t('snooze')} icon={<AlarmClock />} disabled={disabled} placement="down">
            {(close) => (
              <>
                <MailMenuItem onSelect={() => (close(), later('later'))}>
                  {t('snoozeLater')}
                </MailMenuItem>
                <MailMenuItem onSelect={() => (close(), later('tomorrow'))}>
                  {t('snoozeTomorrow')}
                </MailMenuItem>
                <MailMenuItem onSelect={() => (close(), later('week'))}>
                  {t('snoozeWeek')}
                </MailMenuItem>
                <MailMenuItem onSelect={() => (close(), setPicking(true))}>
                  {t('snoozePick')}
                </MailMenuItem>
              </>
            )}
          </MailMenu>
        )}
        <MailMenu label={t('move')} icon={<FolderInput />} disabled={disabled} placement="down">
          {(close) =>
            targets.map((target) => {
              const key = folderKey(target.role);
              return (
                <MailMenuItem
                  key={target.id}
                  onSelect={() => (close(), onAction('move', target.id))}
                >
                  {key ? t(key) : target.name}
                </MailMenuItem>
              );
            })
          }
        </MailMenu>
        {act(
          starred ? t('unstar') : t('star'),
          starred ? 'unstar' : 'star',
          <Star className={starred ? 'fill-current' : undefined} />,
        )}
        {act(t('markUnread'), 'unread', <Mail />)}
      </div>
      {picking && (
        <MailSnoozeForm
          disabled={disabled}
          onSnooze={(until) => (setPicking(false), onSnooze(until))}
          onCancel={() => setPicking(false)}
        />
      )}
    </div>
  );
}
