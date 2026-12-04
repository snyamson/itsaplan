import { useTranslations } from 'next-intl';

export default function DocumentBlockEmbedNotice({
  kind,
}: {
  kind: 'unavailable' | 'nested' | 'loading';
}) {
  const t = useTranslations('documents.liveBlock');

  return (
    <div className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{t(kind)}</div>
  );
}
