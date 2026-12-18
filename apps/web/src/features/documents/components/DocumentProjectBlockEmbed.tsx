'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { qk } from '@/services/queryKeys';
import { documentPath } from '@/utils/paths';
import { revScope } from '@/utils/revScopes';
import { useDocumentQuery } from '../services/documents.service';
import { embeddedContent } from '../utils/blockEmbeds';
import DocumentBlockEmbedContent from './DocumentBlockEmbedContent';
import DocumentBlockEmbedNotice from './DocumentBlockEmbedNotice';

export default function DocumentProjectBlockEmbed({
  projectKey,
  documentId,
  blockId,
}: {
  projectKey: string;
  documentId: number;
  blockId: string;
}) {
  const t = useTranslations('documents');
  const ws = useWorkspaceSlug();
  const source = useDocumentQuery(projectKey, documentId);
  useLiveRefresh({
    scope: source.data?.projectId != null ? revScope.documents(source.data.projectId) : null,
    targets: [qk.document(projectKey, documentId)],
  });

  if (source.isPending) return <DocumentBlockEmbedNotice kind="loading" />;
  const content = embeddedContent(source.data?.contentJson, blockId);
  if (!content) return <DocumentBlockEmbedNotice kind="unavailable" />;

  return (
    <DocumentBlockEmbedContent documentId={documentId} content={content}>
      <Link
        href={`${documentPath(ws, projectKey, documentId)}#block-${blockId}`}
        className="flex items-center gap-1 hover:text-foreground"
      >
        <span className="truncate" dir="auto">
          {source.data?.title.trim() || t('untitled')}
        </span>
        <ArrowUpRight className="size-3.5 shrink-0 rtl:-scale-x-100" />
      </Link>
    </DocumentBlockEmbedContent>
  );
}
