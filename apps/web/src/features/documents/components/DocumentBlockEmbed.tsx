'use client';

import { useContext } from 'react';
import { DocumentEmbedContext } from '../context/documentEmbedContext';
import DocumentBlockEmbedNotice from './DocumentBlockEmbedNotice';
import DocumentProjectBlockEmbed from './DocumentProjectBlockEmbed';
import DocumentSharedBlockEmbed from './DocumentSharedBlockEmbed';

export default function DocumentBlockEmbed({
  documentId,
  blockId,
}: {
  documentId: number | null;
  blockId: string | null;
}) {
  const { projectKey, share, depth } = useContext(DocumentEmbedContext);
  if (!documentId || !blockId) return <DocumentBlockEmbedNotice kind="unavailable" />;
  if (depth > 0) return <DocumentBlockEmbedNotice kind="nested" />;
  // A public link shows only the pages it opens.
  if (share) {
    return share.pageIds.has(documentId) ? (
      <DocumentSharedBlockEmbed token={share.token} documentId={documentId} blockId={blockId} />
    ) : (
      <DocumentBlockEmbedNotice kind="unavailable" />
    );
  }
  if (!projectKey) return <DocumentBlockEmbedNotice kind="unavailable" />;
  return (
    <DocumentProjectBlockEmbed projectKey={projectKey} documentId={documentId} blockId={blockId} />
  );
}
