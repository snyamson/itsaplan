import { useTranslations } from 'next-intl';
import type { MailSettings, PreferencesPatch } from '../services/mailSettings.service';
import MailSelect from './MailSelect';

const TRASH = ['never', '7', '14', '30', '90', '365'] as const;
const REMOTE = [
  ['ask', 'remoteAsk'],
  ['new_sender', 'remoteNewSender'],
  ['allow', 'remoteAllow'],
] as const;

// Each choice is saved as it is made.
export default function MailPreferences({
  preferences,
  limits,
  onChange,
}: {
  preferences: MailSettings['preferences'];
  limits: MailSettings['limits'];
  onChange: (patch: PreferencesPatch) => void;
}) {
  const t = useTranslations('pro.mail');
  const row = 'flex flex-wrap items-center gap-2 text-sm';
  const trash = preferences.trashDays === null ? 'never' : String(preferences.trashDays);
  // A retention set elsewhere stays selectable.
  const days = [...new Set([...TRASH, trash])];

  return (
    <div className="space-y-3">
      <label className={row}>
        <input
          type="checkbox"
          name="spamProtection"
          checked={preferences.spamProtection}
          onChange={(event) => onChange({ spamProtection: event.target.checked })}
        />
        {t('spamFilter')}
      </label>
      <label className={row}>
        <input
          type="checkbox"
          name="fullAddresses"
          checked={preferences.fullAddresses}
          onChange={(event) => onChange({ fullAddresses: event.target.checked })}
        />
        {t('fullAddresses')}
      </label>
      <div className={row}>
        <span>{t('remoteContent')}</span>
        <MailSelect
          name="remoteContent"
          value={preferences.remoteContent}
          onChange={(mode) => onChange({ remoteContent: mode })}
          options={REMOTE.map(([id, key]) => [id as string, t(key)] as const)}
        />
      </div>
      <div className={row}>
        <span>{t('trashDays')}</span>
        <MailSelect
          name="trashDays"
          value={trash}
          onChange={(value) => onChange({ trashDays: value === 'never' ? null : Number(value) })}
          options={days.map((day) => [day, day === 'never' ? t('trashNever') : day] as const)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {t('attachmentLimit', { mb: limits.attachmentMaxMb })}
      </p>
    </div>
  );
}
