import { useTranslations } from 'next-intl';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { snoozeTimes } from '../utils/mailSnoozeTimes';
import MailMenu from './MailMenu';
import MailMenuItem from './MailMenuItem';

// Send now, or from the arrow beside it, send at a time that suits the reader.
export default function MailSendButton({
  disabled,
  onSend,
  onPick,
}: {
  disabled: boolean;
  onSend: (scheduledAt?: string) => void;
  onPick: () => void;
}) {
  const t = useTranslations('pro.mail');
  const later = (key: 'later' | 'tomorrow' | 'week') =>
    onSend(snoozeTimes(new Date())[key].toISOString());
  return (
    <div className="flex">
      <Button
        type="button"
        size="lg"
        className="rounded-e-none px-6"
        disabled={disabled}
        onClick={() => onSend()}
      >
        {t('send')}
      </Button>
      <MailMenu
        label={t('sendOptions')}
        icon={<ChevronDown />}
        variant="default"
        disabled={disabled}
        className="h-10 rounded-s-none border-s border-primary-foreground/30"
      >
        {(close) => (
          <>
            <MailMenuItem onSelect={() => (close(), later('later'))}>
              {t('snoozeLater')}
            </MailMenuItem>
            <MailMenuItem onSelect={() => (close(), later('tomorrow'))}>
              {t('snoozeTomorrow')}
            </MailMenuItem>
            <MailMenuItem onSelect={() => (close(), later('week'))}>{t('snoozeWeek')}</MailMenuItem>
            <MailMenuItem onSelect={() => (close(), onPick())}>{t('snoozePick')}</MailMenuItem>
          </>
        )}
      </MailMenu>
    </div>
  );
}
