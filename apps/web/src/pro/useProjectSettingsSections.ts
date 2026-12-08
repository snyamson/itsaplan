'use client';

import type { ProjectDetail } from '@/lib/api/endpoints/projects';
import type { SettingsSection } from '@/utils/settingsSections';
import useCoreSections from '../ce/useProjectSettingsSections';
import FormsPage from './forms/FormsPage';
import WorkflowsPage from './workflows/WorkflowsPage';

// The sections of ../ce, with the page of each Pro feature in place of its preview.
const PRO_PAGES: Record<string, SettingsSection['Component']> = {
  forms: FormsPage,
  workflows: WorkflowsPage,
};

export default function useProjectSettingsSections(
  project: ProjectDetail | null,
  core: SettingsSection[],
): SettingsSection[] {
  return useCoreSections(project, core).map((section) =>
    PRO_PAGES[section.slug] ? { ...section, Component: PRO_PAGES[section.slug] } : section,
  );
}
