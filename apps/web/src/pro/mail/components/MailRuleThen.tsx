import { useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import type { MailFolder } from '../services/mail.service';
import type { MailRuleInput } from '../services/mailRules.service';
import { folderKey } from '../utils/mailFolders';
import MailSelect from './MailSelect';

// What a rule does with a message, and only the fields that choice needs.
export default function MailRuleThen({
  folders,
  field,
  action,
  folder,
  forwardTo,
  keepCopy,
  onAction,
  onFolder,
  onForwardTo,
  onKeepCopy,
}: {
  folders: MailFolder[];
  field: MailRuleInput['field'];
  action: MailRuleInput['action'];
  folder: string;
  forwardTo: string;
  keepCopy: boolean;
  onAction: (action: MailRuleInput['action']) => void;
  onFolder: (folder: string) => void;
  onForwardTo: (address: string) => void;
  onKeepCopy: (keep: boolean) => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{t('then')}</span>
      <MailSelect
        name="action"
        value={action}
        onChange={onAction}
        options={[
          ['move', t('actionMove')],
          ...(field === 'body' ? [] : [['forward', t('actionForward')] as const]),
          ['spam', t('actionJunk')],
          ['trash', t('actionTrash')],
        ]}
      />
      {action === 'move' && (
        <MailSelect
          name="folder"
          value={folder}
          onChange={onFolder}
          options={folders.map((target) => {
            const key = folderKey(target.role);
            return [target.id, key ? t(key) : target.name] as const;
          })}
        />
      )}
      {action === 'forward' && (
        <>
          <Input
            name="forwardTo"
            type="email"
            required
            dir="ltr"
            className="w-56"
            aria-label={t('address')}
            placeholder={t('address')}
            value={forwardTo}
            onChange={(event) => onForwardTo(event.target.value)}
          />
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={keepCopy}
              onChange={(event) => onKeepCopy(event.target.checked)}
            />
            {t('keepCopy')}
          </label>
        </>
      )}
    </div>
  );
}
