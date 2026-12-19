'use client';

import type { DocumentActionDialogProps } from '@/utils/documentExtensions';
import SaveTemplateDialog from './SaveTemplateDialog';

export default function SaveAsBlockDialog(props: DocumentActionDialogProps) {
  return <SaveTemplateDialog {...props} kind="block" />;
}
