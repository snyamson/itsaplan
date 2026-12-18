'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { MessageSquareText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { ProjectDocument } from '@/lib/api/endpoints/documents';
import type { LinkLevel } from '@/lib/api/endpoints/guests';
import type { SharedDocumentBundle } from '@/lib/api/endpoints/share';
import { useDocumentCollaboration } from '../../hooks/useDocumentCollaboration';
import { useDocumentCommentMarks } from '../../hooks/useDocumentCommentMarks';
import { useDocumentEditorPanels } from '../../hooks/useDocumentEditorPanels';
import { useDocumentGuest } from '../../context/documentGuestContext';
import DocumentCommentsPanel from '../page/DocumentCommentsPanel';
import DocumentGuestCommentButton from './DocumentGuestCommentButton';
import DocumentShareArticle from './DocumentShareArticle';

// A shared page opened by someone with no account whose link lets them comment, or also
// edit. Its comments and its edits go through the link's routes (see DocumentGuestContext).
export default function DocumentShareGuest({
  token,
  shared,
  level,
  onOpen,
  onOpenIssue,
}: {
  token: string;
  shared: SharedDocumentBundle;
  level: Exclude<LinkLevel, 'view'>;
  onOpen: (pageId: number | null) => void;
  onOpenIssue: (issueId: number) => void;
}) {
  const t = useTranslations('documents');
  const [editor, setEditor] = useState<Editor | null>(null);
  const onEditor = useCallback((next: Editor | null) => setEditor(next), []);
  const panels = useDocumentEditorPanels(null);
  const guest = useDocumentGuest();
  const { document, space } = shared;
  const spaceKey = space.key ?? '';
  const editing = level === 'edit';
  const [saved, setSaved] = useState(document);
  const collaboration = useDocumentCollaboration({
    editor,
    spaceKey,
    document: saved as unknown as ProjectDocument,
    userId: 'guest',
    enabled: editing,
    onSaved: (next) => setSaved((current) => ({ ...current, version: next.version })),
  });
  const version = editing ? collaboration.version : document.version;
  // Without an editing session, a change a member saves reaches the page through the re-read.
  const shownVersion = useRef(document.version);
  useEffect(() => {
    if (editing || !editor || shownVersion.current === document.version) return;
    shownVersion.current = document.version;
    editor.commands.setContent(document.contentJson ?? document.content, { emitUpdate: false });
  }, [editing, editor, document]);
  useDocumentCommentMarks(
    editor,
    spaceKey,
    document.id,
    panels.showThread,
    version,
    editing ? collaboration.ready : true,
    panels.commentsOpen ? panels.activeCommentId : null,
  );

  return (
    <>
      <main key={document.id} className="min-w-0 flex-1 overflow-y-auto">
        <div className="flex flex-wrap items-center gap-2 px-[clamp(1rem,4vw,3.5rem)] pt-4">
          <p className="me-auto text-[13px] text-muted-foreground">
            {editing ? t('guest.canEdit') : t('guest.canComment')}
            {guest?.name && (
              <>
                {' '}
                {t('guest.commentingAs', { name: guest.name })}{' '}
                <button
                  type="button"
                  className="underline underline-offset-2 hover:text-foreground"
                  onClick={guest.changeName}
                >
                  {t('guest.changeName')}
                </button>
              </>
            )}
          </p>
          <DocumentGuestCommentButton
            editor={editor}
            onComment={(selection) => {
              // A thread starts once the guest has a name; declining leaves the page as it was.
              void guest?.askName().then(
                () => panels.commentOn(selection),
                () => undefined,
              );
            }}
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8"
            aria-pressed={panels.commentsOpen}
            onClick={panels.toggleComments}
          >
            <MessageSquareText />
            {t('comments.title')}
          </Button>
        </div>
        <DocumentShareArticle
          token={token}
          shared={shared}
          onOpen={onOpen}
          onOpenIssue={onOpenIssue}
          editable={editing}
          onEditor={onEditor}
        />
      </main>
      {panels.commentsOpen && (
        <DocumentCommentsPanel
          editor={editor}
          spaceKey={spaceKey}
          documentId={document.id}
          version={version}
          selection={panels.commentSelection}
          canComment
          activeId={panels.activeCommentId}
          linkedId={null}
          onActiveChange={panels.setActiveCommentId}
          onLinkShown={panels.onLinkShown}
          onClose={panels.closeComments}
          onDraftClose={panels.clearSelection}
        />
      )}
    </>
  );
}
