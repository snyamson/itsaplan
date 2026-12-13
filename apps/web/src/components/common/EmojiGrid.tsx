import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { EMOJI_GROUPS } from '@/utils/emojiGroups';

// The pinned row first, then every emoji by group. The caller draws each emoji button.
export default function EmojiGrid({
  pinned,
  renderEmoji,
}: {
  pinned: readonly string[];
  renderEmoji: (emoji: string) => ReactNode;
}) {
  const t = useTranslations('common.emojiGroups');

  return (
    <div className="max-h-72 overflow-y-auto" dir="ltr">
      <div className="grid grid-cols-[repeat(8,32px)] gap-0.5">{pinned.map(renderEmoji)}</div>
      {EMOJI_GROUPS.map((group) => (
        <section key={group.key}>
          <h3 className="mt-2 mb-1 text-xs font-medium text-muted-foreground">{t(group.key)}</h3>
          <div className="grid grid-cols-[repeat(8,32px)] gap-0.5">
            {group.emoji.map(renderEmoji)}
          </div>
        </section>
      ))}
    </div>
  );
}
