import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function MailComposerHeader({
  title,
  saved,
  disabled,
  onClose,
}: {
  title: string;
  saved: 'saving' | 'saved' | null;
  disabled: boolean;
  onClose: () => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <header className="flex items-center gap-3 border-b px-5 py-3">
      <h2 dir="auto" className="text-base font-semibold">
        {title}
      </h2>
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {saved === 'saving' ? t('saving') : saved === 'saved' ? t('draftSaved') : ''}
      </p>
      <Button
        size="icon"
        variant="ghost"
        className="ms-auto"
        aria-label={t('close')}
        disabled={disabled}
        onClick={onClose}
      >
        <X />
      </Button>
    </header>
  );
}
