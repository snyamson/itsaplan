import { useTranslations } from 'next-intl';
import { BellRing } from 'lucide-react';
import MailMenu from './MailMenu';
import MailMenuItem from './MailMenuItem';

// Whether, and after how many days, to be reminded when nobody has replied.
export default function MailReminderMenu({
  value,
  disabled,
  onChange,
}: {
  value: number | null;
  disabled: boolean;
  onChange: (days: number | null) => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <MailMenu
      label={t('remindAfter')}
      icon={<BellRing />}
      active={value !== null}
      disabled={disabled}
    >
      {(close) => (
        <>
          <MailMenuItem checked={value === null} onSelect={() => (close(), onChange(null))}>
            {t('remindNone')}
          </MailMenuItem>
          {[1, 3, 7].map((days) => (
            <MailMenuItem
              key={days}
              checked={value === days}
              onSelect={() => (close(), onChange(days))}
            >
              {days}
            </MailMenuItem>
          ))}
        </>
      )}
    </MailMenu>
  );
}
