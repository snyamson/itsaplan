'use client';

import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import { Input } from '@/components/ui/input';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import { useSaveTemplate, type TemplateKind } from './templates.service';

// What the editor holds as a template: the page, or for a block the selected part of it.
function contentOf(editor: Editor, kind: TemplateKind) {
  const { from, to, empty } = editor.state.selection;
  if (kind === 'page' || empty) return editor.getJSON();
  return { type: 'doc', content: editor.state.doc.slice(from, to).content.toJSON() };
}

export default function SaveTemplateDialog({
  editor,
  kind,
  onClose,
}: {
  editor: Editor | null;
  kind: TemplateKind;
  onClose: () => void;
}) {
  const t = useTranslations('pro.templates');
  const workspaceId = useCurrentWorkspace()?.id;
  const [name, setName] = useState('');
  const save = useSaveTemplate(workspaceId ?? 0);
  if (!editor || !workspaceId) return null;
  return (
    <ConfirmDialog
      title={t(kind === 'page' ? 'saveAsTemplate' : 'saveAsBlock')}
      confirmLabel={t('save')}
      confirmDisabled={!name.trim()}
      destructive={false}
      onClose={onClose}
      onConfirm={async () => {
        await save.mutateAsync({ kind, name: name.trim(), content: contentOf(editor, kind) });
        toast.success(t('saved'));
        onClose();
      }}
    >
      <Input
        autoFocus
        dir="auto"
        maxLength={120}
        aria-label={t('name')}
        placeholder={t('name')}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </ConfirmDialog>
  );
}
