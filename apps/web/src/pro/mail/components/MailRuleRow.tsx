import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { MailFolder } from '../services/mail.service';
import type { MailRule } from '../services/mailRules.service';
import { folderKey } from '../utils/mailFolders';
import MailConfirmButton from './MailConfirmButton';

const FIELD_KEYS = { sender: 'sender', subject: 'subject', body: 'bodyText' } as const;
const ACTION_KEYS = {
  move: 'actionMove',
  forward: 'actionForward',
  spam: 'actionJunk',
  trash: 'actionTrash',
  reject: 'actionReject',
} as const;

export default function MailRuleRow({
  rule,
  folders,
  onEdit,
  onRemove,
}: {
  rule: MailRule;
  folders: MailFolder[];
  onEdit: () => void;
  onRemove: () => void;
}) {
  const t = useTranslations('pro.mail');
  const folder = folders.find(({ id }) => id === rule.folder);
  const key = folder && folderKey(folder.role);
  const target =
    rule.action === 'forward'
      ? rule.forwardTo
      : rule.action === 'move' && folder
        ? key
          ? t(key)
          : folder.name
        : '';
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm">
      <p className="min-w-0 flex-1">
        {t('when')} {t(FIELD_KEYS[rule.field])} {t(rule.operator)} <bdi>“{rule.value}”</bdi>.{' '}
        {t('then')} {t(ACTION_KEYS[rule.action])} <bdi>{target}</bdi>
      </p>
      <Button size="sm" variant="ghost" onClick={onEdit}>
        {t('edit')}
      </Button>
      <MailConfirmButton confirm={t('confirmRemove')} onConfirm={onRemove}>
        {t('remove')}
      </MailConfirmButton>
    </div>
  );
}
