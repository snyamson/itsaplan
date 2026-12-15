'use client';

import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { MessageSquarePlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { DocumentSelection } from '../DocumentSelectionActions';

// Starts a comment on the text selected in the page, which a guest cannot do from the
// editor's own menu.
export default function DocumentGuestCommentButton({
  editor,
  onComment,
}: {
  editor: Editor | null;
  onComment: (selection: DocumentSelection) => void;
}) {
  const t = useTranslations('documents');
  const [selection, setSelection] = useState<DocumentSelection | null>(null);
  useEffect(() => {
    if (!editor) return;
    const update = () => {
      const { from, to, empty } = editor.state.selection;
      const quote = editor.state.doc.textBetween(from, to, '\n');
      setSelection(!empty && quote.trim() ? { from, to, quote } : null);
    };
    editor.on('selectionUpdate', update);
    update();
    return () => {
      editor.off('selectionUpdate', update);
    };
  }, [editor]);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-8"
      disabled={!selection}
      title={selection ? undefined : t('guest.selectText')}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => selection && onComment(selection)}
    >
      <MessageSquarePlus />
      {t('guest.commentOnSelection')}
    </Button>
  );
}
