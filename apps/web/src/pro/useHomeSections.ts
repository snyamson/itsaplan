'use client';

import type { HomeMenu, HomeSections } from '@/utils/homeSections';
import coreSections from '../ce/useHomeSections';
import HomeWorkflowsPage from './workflows/HomeWorkflowsPage';

// The sections of ../ce, with the workflows page in place of its preview.
export default function useHomeSections(core: HomeMenu): HomeSections {
  const menu = coreSections(core);
  return {
    ...menu,
    sections: menu.sections.map((section) =>
      section.slug === 'workflows' ? { ...section, Component: HomeWorkflowsPage } : section,
    ),
  };
}
