import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { getDocument } from '@/lib/api/endpoints/documents';
import { inlineBlockEmbeds } from '../utils/blockEmbeds';
import { writeBlocks } from '../utils/writeBlocks';

// Writes a page's live blocks into its exported Markdown or HTML.
export function useInlineBlockEmbeds(projectKey: string) {
  const t = useTranslations('documents.liveBlock');
  return useCallback(
    (content: string, format: 'markdown' | 'html') =>
      inlineBlockEmbeds({
        content,
        load: (id) =>
          getDocument(projectKey, id)
            .then((page) => page.contentJson)
            .catch(() => null),
        render: (blocks) => writeBlocks(blocks, format),
        unavailable: format === 'html' ? `<p>${t('unavailable')}</p>` : t('unavailable'),
      }),
    [projectKey, t],
  );
}
