import { useTranslations } from 'next-intl';

// The messages folded out of a long conversation, stood for by how many there are.
export default function MailThreadGroup({ count, onOpen }: { count: number; onOpen: () => void }) {
  const t = useTranslations('pro.mail');
  return (
    <div className="flex items-center gap-3 px-1">
      <button
        type="button"
        aria-label={t('showHidden')}
        title={t('showHidden')}
        className="flex size-9 items-center justify-center rounded-full border bg-card text-sm font-medium hover:bg-muted"
        onClick={onOpen}
      >
        {count}
      </button>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}
