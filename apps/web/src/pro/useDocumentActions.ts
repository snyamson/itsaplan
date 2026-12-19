'use client';

import { LayoutTemplate, SquareDashedText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/react';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import type { DocumentAction, DocumentActionContext } from '@/utils/documentExtensions';
import SaveAsBlockDialog from './doc-templates/SaveAsBlockDialog';
import SaveAsPageDialog from './doc-templates/SaveAsPageDialog';
import StartFromTemplateDialog from './doc-templates/StartFromTemplateDialog';
import { getTemplate, useTemplatesQuery } from './doc-templates/templates.service';

// What the templates add to a page: starting an empty one from a template, a saved block under
// "/", and saving the page or a selection for those who may change the templates.
export default function useDocumentActions(
  context: DocumentActionContext | null,
): DocumentAction[] {
  const t = useTranslations('pro.templates');
  const { data } = useTemplatesQuery(useCurrentWorkspace()?.id);
  if (!context || !data) return [];
  const blocks = data.items.filter((one) => one.kind === 'block');
  const actions: DocumentAction[] = [
    ...(data.items.some((one) => one.kind === 'page')
      ? [
          {
            key: 'start-from-template',
            label: t('startFrom'),
            icon: LayoutTemplate,
            places: ['empty'],
            Dialog: StartFromTemplateDialog,
          } satisfies DocumentAction,
        ]
      : []),
    ...blocks.map((block): DocumentAction => ({
      key: `block-${block.id}`,
      label: block.name,
      icon: SquareDashedText,
      places: ['slash'],
      run: (editor: Editor | null) => {
        void getTemplate(block.id).then(({ content }) =>
          editor
            ?.chain()
            .focus()
            .insertContent(content.content ?? [])
            .run(),
        );
      },
    })),
  ];
  if (data.canChange) {
    actions.push(
      {
        key: 'save-as-template',
        label: t('saveAsTemplate'),
        icon: LayoutTemplate,
        places: ['page'],
        Dialog: SaveAsPageDialog,
      },
      {
        key: 'save-as-block',
        label: t('saveAsBlock'),
        icon: SquareDashedText,
        places: ['selection'],
        Dialog: SaveAsBlockDialog,
      },
    );
  }
  return actions;
}
