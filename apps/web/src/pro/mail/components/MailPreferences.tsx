import { useTranslations } from 'next-intl';
import type { MailSettings, PreferencesPatch } from '../services/mailSettings.service';
import MailSelect from './MailSelect';

const TRASH = ['never', '7', '14', '30', '90', '365'] as const;
const UNDO = ['0', '5', '10', '15', '30'] as const;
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
      <div className={row}>
        <span>{t('undoWindow')}</span>
        <MailSelect
          name="undoSendSeconds"
          value={String(preferences.undoSendSeconds)}
          onChange={(value) => onChange({ undoSendSeconds: Number(value) })}
          options={UNDO.map((seconds) => [seconds, seconds === '0' ? t('off') : seconds] as const)}
        />
      </div>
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
