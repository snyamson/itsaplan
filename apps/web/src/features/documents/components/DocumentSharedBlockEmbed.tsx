'use client';

import { useQuery } from '@tanstack/react-query';
import { getSharedDocument } from '@/lib/api/endpoints/share';
import { embeddedContent } from '../utils/blockEmbeds';
import DocumentBlockEmbedContent from './DocumentBlockEmbedContent';
import DocumentBlockEmbedNotice from './DocumentBlockEmbedNotice';

export default function DocumentSharedBlockEmbed({
  token,
  documentId,
  blockId,
}: {
  token: string;
  documentId: number;
  blockId: string;
}) {
  const source = useQuery({
    queryKey: ['shared-block', token, documentId],
    queryFn: () => getSharedDocument(token, documentId),
  });

  if (source.isPending) return <DocumentBlockEmbedNotice kind="loading" />;
  const content = embeddedContent(source.data?.document.contentJson, blockId);
  if (!content) return <DocumentBlockEmbedNotice kind="unavailable" />;
  return <DocumentBlockEmbedContent documentId={documentId} content={content} />;
}
