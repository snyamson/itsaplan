'use client';

import { LayoutTemplate } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { DocumentPlaces, DocumentScope } from '@/utils/documentExtensions';
import DocumentTemplatesPage from './doc-templates/DocumentTemplatesPage';

// The templates under Home in the Docs rail of a project and of the workspace.
export default function useDocumentPlaces(_scope: DocumentScope): DocumentPlaces {
  const t = useTranslations('pro.templates');
  return {
    places: [
      {
        slug: 'templates',
        label: t('title'),
        icon: LayoutTemplate,
        position: 'top',
        Component: DocumentTemplatesPage,
      },
    ],
    pending: false,
  };
}
