import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';
import MailToolbarButton from './MailToolbarButton';

// The star on a folded message: pressing it must not also open the message.
export default function MailStarButton({
  starred,
  onToggle,
}: {
  starred: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <span
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <MailToolbarButton
        label={starred ? t('unstar') : t('star')}
        disabled={false}
        onClick={onToggle}
        className="size-7"
      >
        <Star className={starred ? 'fill-current' : undefined} />
      </MailToolbarButton>
    </span>
  );
}
