import { type MouseEvent, useCallback, useMemo } from 'react';
import type { Editor } from '@tiptap/core';
import { useTranslations } from 'next-intl';
import type { SharedDocumentBundle } from '@/lib/api/endpoints/share';
import { useRelativeTime } from '@/context/relativeTimeContext';
import { cn } from '@/lib/utils';
import { DatabaseContext } from '@/cloud';
import { rewriteSharedLinks, sharedLinkTarget, sharedPageOf } from '../../utils/sharedLinks';
import { DocumentEmbedContext } from '../../context/documentEmbedContext';
import DocumentCover from '../DocumentCover';
import DocumentMarkdownEditor from '../DocumentMarkdownEditor';
import DocumentShareIssues from './DocumentShareIssues';

const noop = () => {};

// One page of a shared document, read only: its cover, title, content and the work items
// it names. A link to another page of the share opens it in place. The text keeps to a
// 720px column unless the page is set to full width.
export default function DocumentShareArticle({
  token,
  shared,
  onOpen,
  onOpenIssue,
  editable = false,
  onEditor,
}: {
  token: string;
  shared: SharedDocumentBundle;
  onOpen: (pageId: number | null) => void;
  onOpenIssue: (issueId: number) => void;
  // A link that allows editing opens the page in the collaborative editor.
  editable?: boolean;
  onEditor?: (editor: Editor | null) => void;
}) {
  const t = useTranslations('documents');
  const relativeTime = useRelativeTime();
  const { document, pages } = shared;
  const lockedTitle = t('lockedLink');
  const pageIds = useMemo(() => new Set(pages.map((page) => page.id)), [pages]);
  const rootId = pages[0].id;

  const onReady = useCallback(
    (editor: Editor | null) => {
      onEditor?.(editor);
      if (!editor) return;
      const share = { token, origin: window.location.origin, rootId, pageIds };
      rewriteSharedLinks(editor, share, lockedTitle);
    },
    [token, rootId, pageIds, lockedTitle, onEditor],
  );

  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    // An issue chip opens its issue through the IssueRef extension.
    const link = (event.target as Element).closest?.('a[href]:not(.issue-ref)');
    if (!(link instanceof HTMLAnchorElement)) return;
    // A link rewritten to the share, or one still pointing at a page of it: loading the editing
    // session or a re-read replaces the rewritten links, and an editable page keeps its own.
    const rewritten = sharedPageOf(link.href, window.location.origin, token);
    const target = sharedLinkTarget(link.href, window.location.origin, pageIds);
    const pageId =
      rewritten !== undefined
        ? rewritten
        : target && target !== 'locked'
          ? target.pageId === rootId
            ? null
            : target.pageId
          : undefined;
    if (pageId === undefined) return;
    event.preventDefault();
    onOpen(pageId);
  };

  return (
    <article onClick={onClick} className="min-w-0 pb-40">
      {document.cover && (
        <DocumentCover
          cover={document.cover}
          position={document.coverPosition}
          className="h-[clamp(120px,30vh,280px)]"
        />
      )}
      <div
        className={cn(
          'mx-auto box-content px-[clamp(1rem,4vw,3.5rem)] pt-12',
          !document.fullWidth && 'max-w-180',
        )}
      >
        <h1
          className="flex items-center gap-3 text-[clamp(1.875rem,4vw,2.5rem)] leading-[1.12] font-semibold tracking-[-0.035em] text-balance"
          dir="auto"
        >
          {document.icon && (
            <span className="shrink-0" aria-hidden>
              {document.icon}
            </span>
          )}
          <span className="min-w-0 break-words">{document.title || t('untitled')}</span>
        </h1>
        <p className="mt-2.5 mb-8 text-[13px] text-muted-foreground">
          {t('updated', { time: relativeTime(document.updatedAt) })}
        </p>
        {!document.content.trim() && (
          <p className="text-base text-subtle-foreground">{t('sharedPageEmpty')}</p>
        )}
        <DocumentEmbedContext.Provider
          value={{ projectKey: null, share: { token, pageIds }, depth: 0 }}
        >
          <DatabaseContext.Provider
            value={{ projectKey: null, documentId: document.id, shareToken: token }}
          >
            <DocumentMarkdownEditor
              key={document.id}
              defaultValue={document.content}
              defaultJson={document.contentJson}
              editable={editable}
              collaborative={editable}
              placeholder=""
              onReady={onReady}
              onChange={noop}
              onBlur={noop}
            />
          </DatabaseContext.Provider>
        </DocumentEmbedContext.Provider>
        <DocumentShareIssues
          projectKey={shared.space.key ?? ''}
          issues={shared.issues}
          onOpen={onOpenIssue}
        />
      </div>
    </article>
  );
}
