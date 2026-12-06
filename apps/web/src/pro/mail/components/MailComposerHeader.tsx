import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type MailComposerSize = 'docked' | 'minimized' | 'expanded';

// The dark bar of the writing window: what is being written, and how big the window is.
export default function MailComposerHeader({
  title,
  saved,
  size,
  disabled,
  onSize,
  onClose,
}: {
  title: string;
  saved: 'saving' | 'saved' | null;
  size: MailComposerSize;
  disabled: boolean;
  onSize: (size: MailComposerSize) => void;
  onClose: () => void;
}) {
  const t = useTranslations('pro.mail');
  const folded = size === 'minimized';
  const icon = 'size-8 text-white hover:bg-white/15 hover:text-white';
  return (
    <header
      className="flex shrink-0 items-center gap-2 bg-neutral-900 px-4 py-2 text-white"
      onDoubleClick={() => onSize(folded ? 'docked' : 'minimized')}
    >
      <h2 dir="auto" className="text-sm font-semibold">
        {title}
      </h2>
      <p aria-live="polite" className="text-xs text-white/60">
        {saved === 'saving' ? t('saving') : saved === 'saved' ? t('draftSaved') : ''}
      </p>
      <div className="ms-auto flex items-center">
        <Button
          size="icon"
          variant="ghost"
          className={icon}
          aria-label={folded ? t('restore') : t('minimize')}
          onClick={() => onSize(folded ? 'docked' : 'minimized')}
        >
          {folded ? <ChevronUp /> : <ChevronDown />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className={icon}
          aria-label={size === 'expanded' ? t('shrink') : t('expand')}
          onClick={() => onSize(size === 'expanded' ? 'docked' : 'expanded')}
        >
          {size === 'expanded' ? <Minimize2 /> : <Maximize2 />}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className={icon}
          aria-label={t('close')}
          disabled={disabled}
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
    </header>
  );
}
