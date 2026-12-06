import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddAlias,
  useCreateMailbox,
  useMailboxes,
  useMailSettings,
  useRemoveAlias,
  useSaveMailbox,
  useSavePreferences,
} from '../services/mailSettings.service';
import MailAliases from './MailAliases';
import MailDomains from './MailDomains';
import MailMailboxList from './MailMailboxList';
import MailNewMailboxForm from './MailNewMailboxForm';
import MailPreferences from './MailPreferences';
import MailSenderForm from './MailSenderForm';
import MailSettingsSection from './MailSettingsSection';
import MailSignatureForm from './MailSignatureForm';
import MailTabs from './MailTabs';
import MailTemplates from './MailTemplates';
import MailVacationForm from './MailVacationForm';

type Tab = 'mailboxes' | 'signatures' | 'vacation' | 'preferences' | 'domains' | 'replies';

// The settings of your mail, a group at a time.
export default function MailSettings() {
  const t = useTranslations('pro.mail');
  const [tab, setTab] = useState<Tab>('mailboxes');
  const settings = useMailSettings();
  const mailboxes = useMailboxes();
  const saveMailbox = useSaveMailbox();
  const savePreferences = useSavePreferences();
  const addAlias = useAddAlias();
  const removeAlias = useRemoveAlias();
  const createMailbox = useCreateMailbox();
  const saved = () => toast.success(t('saved'));

  if (settings.isError) return <p className="p-4 text-sm text-destructive">{t('error')}</p>;
  if (!settings.data) return <Skeleton className="m-4 h-64 flex-1" />;
  const { mailbox, aliases, aliasDomains, preferences, limits } = settings.data;
  const save = (patch: Parameters<typeof saveMailbox.mutate>[0]) =>
    saveMailbox.mutate(patch, { onSuccess: saved });

  return (
    <MailTabs
      label={t('settings')}
      value={tab}
      onChange={(id) => setTab(id as Tab)}
      tabs={[
        { id: 'mailboxes', label: t('mailboxesTab') },
        { id: 'signatures', label: t('signaturesTab') },
        { id: 'vacation', label: t('vacationReply') },
        { id: 'preferences', label: t('preferencesSection') },
        { id: 'domains', label: t('domainsSection') },
        { id: 'replies', label: t('templates') },
      ]}
    >
      {tab === 'mailboxes' && (
        <>
          <MailSettingsSection title={t('mailboxesTab')}>
            <MailMailboxList mailboxes={mailboxes.data ?? []} />
          </MailSettingsSection>
          <MailSettingsSection title={t('senderName')}>
            <MailSenderForm
              address={mailbox.address}
              displayName={mailbox.displayName}
              saving={saveMailbox.isPending}
              onSave={(displayName) => save({ displayName })}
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
          <MailSettingsSection title={t('newMailbox')}>
            <MailNewMailboxForm
              domains={aliasDomains}
              creating={createMailbox.isPending}
              onCreate={(input) => createMailbox.mutate(input, { onSuccess: saved })}
            />
          </MailSettingsSection>
        </>
      )}
      {tab === 'signatures' && (
        <MailSettingsSection title={t('signaturesTab')}>
          <MailSignatureForm
            signature={mailbox.signature}
            saving={saveMailbox.isPending}
            onSave={(signature) => save({ signature })}
          />
        </MailSettingsSection>
      )}
      {tab === 'vacation' && (
        <MailSettingsSection title={t('vacationReply')}>
          <MailVacationForm
            autoReply={mailbox.autoReply}
            saving={saveMailbox.isPending}
            onSave={(autoReply) => save({ autoReply })}
          />
        </MailSettingsSection>
      )}
      {tab === 'preferences' && (
        <MailSettingsSection title={t('preferencesSection')}>
          <MailPreferences
            preferences={preferences}
            limits={limits}
            onChange={(patch) => savePreferences.mutate(patch, { onSuccess: saved })}
          />
        </MailSettingsSection>
      )}
      {tab === 'domains' && (
        <MailSettingsSection title={t('domainsSection')} hint={t('domainsHint')}>
          <MailDomains />
        </MailSettingsSection>
      )}
      {tab === 'replies' && (
        <MailSettingsSection title={t('templates')} hint={t('templatesHint')}>
          <MailTemplates />
        </MailSettingsSection>
      )}
    </MailTabs>
  );
}
