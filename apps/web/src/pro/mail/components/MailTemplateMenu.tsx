import { useTranslations } from 'next-intl';
import { FileText } from 'lucide-react';
import { useMailTemplates } from '../services/mailExtras.service';
import MailMenu from './MailMenu';
import MailMenuItem from './MailMenuItem';

// Saved replies to put into the message, and a way to save this one.
export default function MailTemplateMenu({
  disabled,
  canSave,
  onInsert,
  onSave,
}: {
  disabled: boolean;
  canSave: boolean;
  onInsert: (text: string) => void;
  onSave: () => void;
}) {
  const t = useTranslations('pro.mail');
  const templates = useMailTemplates();
  return (
    <MailMenu label={t('insertTemplate')} icon={<FileText />} disabled={disabled}>
      {(close) => (
        <>
          {templates.data?.map((template) => (
            <MailMenuItem key={template.id} onSelect={() => (close(), onInsert(template.text))}>
              <span dir="auto" className="truncate">
                {template.title}
              </span>
            </MailMenuItem>
          ))}
          {canSave && (
            <MailMenuItem onSelect={() => (close(), onSave())}>{t('saveTemplate')}</MailMenuItem>
          )}
        </>
      )}
    </MailMenu>
  );
}
