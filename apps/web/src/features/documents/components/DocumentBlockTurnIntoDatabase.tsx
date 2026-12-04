import type { Editor } from '@tiptap/react';
import { Table2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { createDatabaseFromTable, tableToDatabase } from '@/cloud';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { documentBlockRange } from '../utils/documentBlocks';

export default function DocumentBlockTurnIntoDatabase({
  editor,
  position,
  projectKey,
  documentId,
}: {
  editor: Editor;
  position: number;
  projectKey: string;
  documentId: number;
}) {
  const t = useTranslations('documents.blocks');
  const range = documentBlockRange(editor, position);
  const input = range ? tableToDatabase(range.node) : null;

  // The database is made first, so a refusal leaves the table as it was.
  const turn = async () => {
    if (!range || !input) return;
    try {
      const databaseId = await createDatabaseFromTable(
        projectKey,
        documentId,
        t('databaseName'),
        input,
      );
      let at: number | null = null;
      editor.state.doc.forEach((node, offset) => {
        if (node === range.node) at = offset;
      });
      if (at === null || !editor.isEditable) return;
      editor
        .chain()
        .insertContentAt(
          { from: at, to: at + range.node.nodeSize },
          { type: 'database', attrs: { databaseId } },
        )
        .run();
    } catch {
      // The api client reports the refusal.
    }
  };

  return (
    <DropdownMenuItem disabled={!input} onSelect={() => void turn()}>
      <Table2 />
      {t('turnIntoDatabase')}
    </DropdownMenuItem>
  );
}
