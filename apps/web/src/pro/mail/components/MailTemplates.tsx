import { useTranslations } from 'next-intl';
import { useDeleteTemplate, useMailTemplates } from '../services/mailExtras.service';
import MailConfirmButton from './MailConfirmButton';

export default function MailTemplates() {
  const t = useTranslations('pro.mail');
  const templates = useMailTemplates();
  const remove = useDeleteTemplate();
  return (
    <div className="space-y-2">
      {templates.data?.length === 0 && <p className="text-sm">{t('noTemplates')}</p>}
      <ul className="space-y-1">
        {templates.data?.map((template) => (
          <li key={template.id} className="flex items-center gap-2 text-sm">
            <span dir="auto" className="flex-1 truncate">
              {template.title}
            </span>
            <MailConfirmButton
              confirm={t('confirmRemove')}
              onConfirm={() => remove.mutate(template.id)}
            >
              {t('remove')}
            </MailConfirmButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
