import type { Editor } from '@tiptap/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { getDocument, type ProjectDocumentSummary } from '@/lib/api/endpoints/documents';
import { DatabasePickerDialog, useCreateDatabaseView, type ViewType } from '@/cloud';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { documentPath } from '@/utils/paths';
import { documentIsTemplate } from '../utils/documentMetadata';
import type { DocumentInsertDialog } from '../utils/documentSlashItems';
import DocumentEmbedBlockDialog from './DocumentEmbedBlockDialog';
import DocumentEmojiDialog from './DocumentEmojiDialog';
import DocumentPickerDialog from './DocumentPickerDialog';

export default function DocumentInsertDialogs({
  editor,
  projectKey,
  documentId,
  dialog,
  onClose,
}: {
  editor: Editor;
  projectKey: string | undefined;
  documentId: number | undefined;
  dialog: DocumentInsertDialog | null;
  onClose: () => void;
}) {
  const t = useTranslations('documents');
  const ws = useWorkspaceSlug();
  const createView = useCreateDatabaseView(projectKey ?? '');
  // A live block takes two steps: the page, then the block in it.
  const [liveSource, setLiveSource] = useState<number | null>(null);
  if (!dialog || !projectKey) return null;

  if (dialog === 'emoji')
    return (
      <DocumentEmojiDialog
        onClose={onClose}
        onPick={(emoji) => {
          onClose();
          if (editor.isEditable) editor.chain().focus().insertContent(emoji).run();
        }}
      />
    );
  if (!projectKey) return null;

  if (dialog === 'database' || dialog.startsWith('database-')) {
    if (!documentId) return null;
    const type = dialog.split('-')[1] as ViewType | undefined;
    const insert = async (databaseId: number) => {
      let viewId: number | null = null;
      try {
        if (type) viewId = await createView(databaseId, type);
      } catch {
        // The api client reports the refusal; the database still goes in, as a table.
      }
      if (!editor.isEditable || editor.isDestroyed) return;
      editor
        .chain()
        .focus()
        .insertContent([{ type: 'database', attrs: { databaseId, viewId } }, { type: 'paragraph' }])
        .run();
    };
    return (
      <DatabasePickerDialog
        projectKey={projectKey}
        documentId={documentId}
        onClose={onClose}
        onPick={(databaseId) => {
          onClose();
          void insert(databaseId);
        }}
      />
    );
  }

  if (dialog === 'liveBlock' && liveSource !== null) {
    const close = () => {
      setLiveSource(null);
      onClose();
    };
    return (
      <DocumentEmbedBlockDialog
        projectKey={projectKey}
        documentId={liveSource}
        onClose={close}
        onPick={(blockId) => {
          close();
          if (!editor.isEditable) return;
          const attrs = { sourceDocumentId: liveSource, sourceBlockId: blockId };
          editor
            .chain()
            .focus()
            .insertContent([{ type: 'blockEmbed', attrs }, { type: 'paragraph' }])
            .run();
        }}
      />
    );
  }

  const linkPage = (page: ProjectDocumentSummary) => {
    if (!editor.isEditable) return;
    const text = page.title.trim() || t('untitled');
    const link = { type: 'link', attrs: { href: documentPath(ws, projectKey, page.id) } };
    editor
      .chain()
      .focus()
      .insertContent([
        { type: 'text', text, marks: [link] },
        { type: 'text', text: ' ' },
      ])
      .run();
  };

  // A copy of the page's content, so a page can serve as a template.
  const insertPage = async (page: ProjectDocumentSummary) => {
    try {
      const source = await getDocument(page.id);
      if (!editor.isEditable || editor.isDestroyed) return;
      const blocks = (source.contentJson as { content?: object[] } | null)?.content;
      editor
        .chain()
        .focus()
        .insertContent(blocks ?? source.content)
        .run();
    } catch {
      toast.error(t('toolbar.insertPageFailed'));
    }
  };

  return (
    <DocumentPickerDialog
      source={{ kind: 'space', key: projectKey }}
      excludeIds={new Set(documentId ? [documentId] : [])}
      title={t(`toolbar.${dialog as 'linkPage' | 'insertPage' | 'template' | 'liveBlock'}`)}
      emptyText={dialog === 'template' ? t('noTemplates') : undefined}
      include={dialog === 'template' ? (page) => documentIsTemplate(page.metadata) : undefined}
      onPick={(page) => {
        if (dialog === 'liveBlock') return setLiveSource(page.id);
        onClose();
        if (dialog === 'linkPage') linkPage(page);
        else void insertPage(page);
      }}
      onClose={onClose}
    />
  );
}
