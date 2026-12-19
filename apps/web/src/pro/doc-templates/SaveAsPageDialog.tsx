'use client';

import type { DocumentActionDialogProps } from '@/utils/documentExtensions';
import SaveTemplateDialog from './SaveTemplateDialog';

export default function SaveAsPageDialog(props: DocumentActionDialogProps) {
  return <SaveTemplateDialog {...props} kind="page" />;
}
