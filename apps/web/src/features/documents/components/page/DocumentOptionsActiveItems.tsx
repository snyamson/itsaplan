import type { ReactNode } from 'react';
import {
  Archive,
  FilePlus2,
  FolderInput,
  ImageIcon,
  ImageOff,
  LayoutTemplate,
  Lock,
  LockOpen,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import DocumentStickyToolbarItem from './DocumentStickyToolbarItem';

// The page menu of a page that is not archived.
export default function DocumentOptionsActiveItems({
  locked,
  stickyToolbar,
  canEdit,
  canCreate,
  canManage,
  canManageLifecycle,
  busy,
  copyItem,
  pinItem,
  readItems,
  onStickyToolbarChange,
  hasCover,
  onCoverPick,
  onCoverRemove,
  isTemplate,
  onTemplateChange,
  onCreateChild,
  onMove,
  onLockChange,
  onArchive,
}: {
  locked: boolean;
  stickyToolbar: boolean;
  canEdit: boolean;
  canCreate: boolean;
  canManage: boolean;
  canManageLifecycle: boolean;
  busy: boolean;
  copyItem: ReactNode;
  pinItem: ReactNode;
  readItems: ReactNode;
  onStickyToolbarChange: (value: boolean) => void;
  hasCover: boolean;
  onCoverPick: () => void;
  onCoverRemove: () => void;
  isTemplate: boolean;
  onTemplateChange: (template: boolean) => void;
  onCreateChild: () => void;
  onMove: () => void;
  onLockChange: (locked: boolean) => void;
  onArchive: () => void;
}) {
  const t = useTranslations('documents');

  return (
    <>
      {canCreate && (
        <DropdownMenuItem onSelect={onCreateChild}>
          <FilePlus2 />
          {t('addSubpage')}
        </DropdownMenuItem>
      )}
      {copyItem}
      {canEdit && (
        // A locked page keeps the item hoverable, so its title says why it is off.
        <DropdownMenuItem
          disabled={busy}
          aria-disabled={locked || undefined}
          title={locked ? t('unlockToMove') : undefined}
          className={locked ? 'opacity-50' : undefined}
          onSelect={(event) => {
            if (locked) event.preventDefault();
            else onMove();
          }}
        >
          <FolderInput />
          {t('moveTo')}
        </DropdownMenuItem>
      )}
      {canEdit && !locked && (
        <DropdownMenuItem disabled={busy} onSelect={onCoverPick}>
          <ImageIcon />
          {t(hasCover ? 'coverChange' : 'coverAdd')}
        </DropdownMenuItem>
      )}
      {canEdit && !locked && hasCover && (
        <DropdownMenuItem disabled={busy} onSelect={onCoverRemove}>
          <ImageOff />
          {t('coverRemove')}
        </DropdownMenuItem>
      )}
      {canEdit && !locked && (
        <DropdownMenuItem disabled={busy} onSelect={() => onTemplateChange(!isTemplate)}>
          <LayoutTemplate />
          {t(isTemplate ? 'templateRemove' : 'templateAdd')}
        </DropdownMenuItem>
      )}
      {pinItem}
      {(canCreate || canEdit) && <DropdownMenuSeparator />}
      {readItems}
      {canManage && (
        <DropdownMenuItem disabled={busy} onSelect={() => onLockChange(!locked)}>
          {locked ? <LockOpen /> : <Lock />}
          {locked ? t('unlock') : t('lock')}
        </DropdownMenuItem>
      )}
      {canEdit && (
        <>
          <DropdownMenuSeparator />
          <DocumentStickyToolbarItem checked={stickyToolbar} onChange={onStickyToolbarChange} />
        </>
      )}
      {canManageLifecycle && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={busy || locked} onSelect={onArchive}>
            <Archive />
            {t('archive')}
          </DropdownMenuItem>
        </>
      )}
    </>
  );
}
