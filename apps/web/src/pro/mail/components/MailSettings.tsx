import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddAlias,
  useMailSettings,
  useRemoveAlias,
  useSaveMailbox,
  useSavePreferences,
} from '../services/mailSettings.service';
import MailAliases from './MailAliases';
import MailDomains from './MailDomains';
import MailMailboxForm from './MailMailboxForm';
import MailPreferences from './MailPreferences';
import MailTemplates from './MailTemplates';
import MailSettingsSection from './MailSettingsSection';

export default function MailSettings() {
  const t = useTranslations('pro.mail');
  const settings = useMailSettings();
  const saveMailbox = useSaveMailbox();
  const savePreferences = useSavePreferences();
  const addAlias = useAddAlias();
  const removeAlias = useRemoveAlias();
  const saved = () => toast.success(t('saved'));

  if (settings.isError) return <p className="p-4 text-sm text-destructive">{t('error')}</p>;
  if (!settings.data) return <Skeleton className="m-4 h-64 flex-1" />;
  const { mailbox, aliases, aliasDomains, preferences, limits } = settings.data;

  return (
    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
      <MailSettingsSection title={t('mailboxSection')}>
        <MailMailboxForm
          mailbox={mailbox}
          saving={saveMailbox.isPending}
          onSave={(patch) => saveMailbox.mutate(patch, { onSuccess: saved })}
        />
      </MailSettingsSection>
      <MailSettingsSection title={t('aliasesSection')} hint={t('aliasHint')}>
        <MailAliases
          aliases={aliases}
          domains={aliasDomains}
          busy={addAlias.isPending || removeAlias.isPending}
          onAdd={(alias) => addAlias.mutate(alias, { onSuccess: saved })}
          onRemove={(id) => removeAlias.mutate(id)}
        />
      </MailSettingsSection>
      <MailSettingsSection title={t('preferencesSection')}>
        <MailPreferences
          preferences={preferences}
          limits={limits}
          onChange={(patch) => savePreferences.mutate(patch, { onSuccess: saved })}
        />
      </MailSettingsSection>
      <MailSettingsSection title={t('templates')} hint={t('templatesHint')}>
        <MailTemplates />
      </MailSettingsSection>
      <MailSettingsSection title={t('domainsSection')} hint={t('domainsHint')}>
        <MailDomains />
      </MailSettingsSection>
    </div>
  );
}
