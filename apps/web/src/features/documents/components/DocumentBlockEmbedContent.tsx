'use client';

import { useContext, useMemo, type ReactNode } from 'react';
import type { JSONContent } from '@tiptap/core';
import { DatabaseContext } from '@/cloud';
import { DocumentEmbedContext } from '../context/documentEmbedContext';
import DocumentMarkdownEditor from './DocumentMarkdownEditor';

const noop = () => {};

// The source page's blocks, drawn by a read-only editor so every kind of block shows.
export default function DocumentBlockEmbedContent({
  documentId,
  content,
  children,
}: {
  documentId: number;
  content: JSONContent[];
  children?: ReactNode;
}) {
  const embed = useContext(DocumentEmbedContext);
  const { shareToken } = useContext(DatabaseContext);
  const json = useMemo(() => ({ type: 'doc', content }), [content]);

  return (
    <div className="border-s-2 ps-3">
      <DocumentEmbedContext.Provider value={{ ...embed, depth: embed.depth + 1 }}>
        {/* A database inside belongs to the source page, which decides what a reader sees. */}
        <DatabaseContext.Provider value={{ projectKey: embed.projectKey, documentId, shareToken }}>
          <DocumentMarkdownEditor
            // The editor reads its content once, so a change at the source remounts it.
            key={JSON.stringify(json)}
            defaultValue=""
            defaultJson={json}
            editable={false}
            placeholder=""
            onReady={noop}
            onChange={noop}
            onBlur={noop}
          />
        </DatabaseContext.Provider>
      </DocumentEmbedContext.Provider>
      {children && <div className="text-xs text-muted-foreground">{children}</div>}
    </div>
  );
}
