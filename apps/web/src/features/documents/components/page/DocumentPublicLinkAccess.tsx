'use client';

import { useTranslations } from 'next-intl';
import type { LinkAccess, LinkLevel } from '@/lib/api/endpoints/guests';

const LEVELS: LinkLevel[] = ['view', 'comment', 'edit'];

const LABEL = {
  view: 'publicLink.accessView',
  comment: 'publicLink.accessComment',
  edit: 'publicLink.accessEdit',
} as const;

// What people with the link may do. Without an account they read, or also comment, or also
// edit the text. The instance turns the two last off.
export default function DocumentPublicLinkAccess({
  link,
  disabled,
  onChange,
}: {
  link: LinkAccess;
  disabled: boolean;
  onChange: (access: LinkLevel) => void;
}) {
  const t = useTranslations('documents');
  if (!link.guestsAllowed) {
    return (
      <p className="mt-2 text-xs leading-[1.45] text-muted-foreground">
        {t('publicLink.guestsOff')}
      </p>
    );
  }

  return (
    <div className="-mx-1.5 mt-1 flex flex-col gap-2 px-1.5 py-2">
      <span className="block text-sm font-medium">{t('publicLink.access')}</span>
      <div
        role="group"
        aria-label={t('publicLink.access')}
        className="flex flex-wrap gap-0.5 self-start rounded-md bg-muted/80 p-0.5"
      >
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            disabled={disabled}
            aria-pressed={link.access === level}
            onClick={() => onChange(level)}
            className="inline-flex h-6 items-center rounded-sm px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
          >
            {t(LABEL[level])}
          </button>
        ))}
      </div>
      {link.access === 'edit' && (
        <p className="text-xs leading-[1.45] text-warning">{t('publicLink.accessWarning')}</p>
      )}
    </div>
  );
}
