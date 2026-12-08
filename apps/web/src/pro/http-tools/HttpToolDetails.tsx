import { useTranslations } from 'next-intl';
import type { HttpTool } from './httpTools.service';

// The definition as someone who may not change it reads it.
export default function HttpToolDetails({
  tool,
  connection,
}: {
  tool: HttpTool;
  connection: string;
}) {
  const field = useTranslations('teams.tools.ownToolPreview');
  const t = useTranslations('pro.httpTools');
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
      <dt className="text-muted-foreground">{t('description')}</dt>
      <dd dir="auto">{tool.description}</dd>
      <dt className="text-muted-foreground">{field('connection')}</dt>
      <dd dir="auto">{connection}</dd>
      <dt className="text-muted-foreground">{field('path')}</dt>
      <dd dir="ltr" className="font-mono break-all">
        {tool.method} {tool.path}
      </dd>
      <dt className="text-muted-foreground">{field('params')}</dt>
      <dd dir="ltr" className="font-mono">
        {tool.params.map((param) => param.name).join(', ') || '—'}
      </dd>
    </dl>
  );
}
