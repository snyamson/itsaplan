'use client';

import type { ProjectDetail } from '@/lib/api/endpoints/projects';
import type { SettingsSection } from '@/utils/settingsSections';
import useCoreSections from '../ce/useProjectSettingsSections';
import WorkflowsPage from './workflows/WorkflowsPage';

export default function useProjectSettingsSections(
  project: ProjectDetail | null,
  core: SettingsSection[],
): SettingsSection[] {
  return useCoreSections(project, core).map((section) =>
    section.slug === 'workflows' ? { ...section, Component: WorkflowsPage } : section,
  );
}
