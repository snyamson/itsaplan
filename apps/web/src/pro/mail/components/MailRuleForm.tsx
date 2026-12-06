import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailFolder } from '../services/mail.service';
import type { MailRuleInput } from '../services/mailRules.service';
import { sortFolders } from '../utils/mailFolders';
import MailRuleThen from './MailRuleThen';
import MailSelect from './MailSelect';

export default function MailRuleForm({
  folders,
  rule,
  priority,
  saving,
  onSave,
  onCancel,
}: {
  folders: MailFolder[];
  rule?: MailRuleInput;
  priority: number;
  saving: boolean;
  onSave: (input: MailRuleInput) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('pro.mail');
  // A rule can only file into folders of your own; Junk and Trash are actions.
  const targets = sortFolders(folders).filter(({ role }) => !role);
  const fallback = targets.length ? 'move' : 'trash';
  const [field, setField] = useState(rule?.field ?? 'sender');
  const [operator, setOperator] = useState(rule?.operator ?? 'contains');
  const [value, setValue] = useState(rule?.value ?? '');
  const [action, setAction] = useState(rule?.action ?? fallback);
  const [folder, setFolder] = useState(rule?.folder ?? targets[0]?.id ?? '');
  const [forwardTo, setForwardTo] = useState(rule?.forwardTo ?? '');
  const [keepCopy, setKeepCopy] = useState(rule?.keepCopy ?? true);

  const pickField = (next: MailRuleInput['field']) => {
    setField(next);
    // Forwarding happens before the body can be read.
    if (next === 'body' && action === 'forward') setAction(fallback);
  };

  return (
    <form
      className="space-y-3 rounded-md border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          field,
          operator,
          value: value.trim(),
          action,
          priority: rule?.priority ?? priority,
          ...(action === 'move' ? { folder } : {}),
          ...(action === 'forward' ? { forwardTo: forwardTo.trim(), keepCopy } : {}),
        });
      }}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{t('when')}</span>
        <MailSelect
          name="field"
          value={field}
          onChange={pickField}
          options={[
            ['sender', t('sender')],
            ['subject', t('subject')],
            ['body', t('bodyText')],
          ]}
        />
        <MailSelect
          name="operator"
          value={operator}
          onChange={setOperator}
          options={[
            ['contains', t('contains')],
            ['exact', t('exact')],
          ]}
        />
        <Input
          required
          maxLength={500}
          dir="auto"
          className="w-56"
          aria-label={t('when')}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <MailRuleThen
        folders={targets}
        field={field}
        action={action}
        folder={folder}
        forwardTo={forwardTo}
        keepCopy={keepCopy}
        onAction={setAction}
        onFolder={setFolder}
        onForwardTo={setForwardTo}
        onKeepCopy={setKeepCopy}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving || !value.trim()}>
          {t('save')}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
