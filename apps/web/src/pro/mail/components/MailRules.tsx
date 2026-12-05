import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { MailFolder } from '../services/mail.service';
import {
  useMailRules,
  useRemoveMailRule,
  useSaveMailRule,
  type MailRule,
  type MailRuleInput,
} from '../services/mailRules.service';
import MailRuleForm from './MailRuleForm';
import MailRuleRow from './MailRuleRow';

// A stored rule back in the shape the form writes.
const toInput = ({ id: _, folder, forwardTo, action, ...rule }: MailRule): MailRuleInput => ({
  ...rule,
  action: action === 'reject' ? 'trash' : action,
  folder: folder ?? undefined,
  forwardTo: forwardTo ?? undefined,
});

export default function MailRules({ folders }: { folders: MailFolder[] }) {
  const t = useTranslations('pro.mail');
  const rules = useMailRules();
  const save = useSaveMailRule();
  const remove = useRemoveMailRule();
  const [editing, setEditing] = useState<string | null>(null);

  const form = (rule?: MailRule) => (
    <MailRuleForm
      folders={folders}
      rule={rule && toInput(rule)}
      priority={rules.data?.length ?? 0}
      saving={save.isPending}
      onCancel={() => setEditing(null)}
      onSave={(input) =>
        save.mutate({ id: rule?.id, input }, { onSuccess: () => setEditing(null) })
      }
    />
  );

  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      <p className="text-sm text-muted-foreground">{t('rulesHint')}</p>
      {rules.isError && <p className="text-sm text-destructive">{t('error')}</p>}
      {rules.data?.length === 0 && <p className="text-sm">{t('noRules')}</p>}
      <ul className="space-y-2">
        {rules.data?.map((rule) => (
          <li key={rule.id}>
            {editing === rule.id ? (
              form(rule)
            ) : (
              <MailRuleRow
                rule={rule}
                folders={folders}
                onEdit={() => setEditing(rule.id)}
                onRemove={() => remove.mutate(rule.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {editing === 'new' ? (
        form()
      ) : (
        <Button size="sm" onClick={() => setEditing('new')}>
          {t('addRule')}
        </Button>
      )}
    </div>
  );
}
