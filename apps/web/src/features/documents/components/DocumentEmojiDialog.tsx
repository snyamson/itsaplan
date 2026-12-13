import { useTranslations } from 'next-intl';
import EmojiGrid from '@/components/common/EmojiGrid';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FREQUENT_ICONS } from '../utils/documentEmoji';

export default function DocumentEmojiDialog({
  onPick,
  onClose,
}: {
  onPick: (emoji: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations('documents.toolbar');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="w-auto">
        <DialogHeader className="text-start">
          <DialogTitle>{t('emoji')}</DialogTitle>
        </DialogHeader>
        <EmojiGrid
          pinned={FREQUENT_ICONS}
          renderEmoji={(emoji) => (
            <button
              key={emoji}
              type="button"
              className="grid size-8 place-items-center rounded-md text-lg leading-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onClick={() => onPick(emoji)}
            >
              {emoji}
            </button>
          )}
        />
      </DialogContent>
    </Dialog>
  );
}
