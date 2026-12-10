'use client';

import { ChartNoAxesColumn } from 'lucide-react';
import type { ProjectDetail } from '@/lib/api/endpoints/projects';
import type { SettingsSection } from '@/utils/settingsSections';
import useCoreSections from '../ce/useProjectSettingsSections';
import FormsPage from './forms/FormsPage';
import ReportsPage from './reports/ReportsPage';
import WorkflowsPage from './workflows/WorkflowsPage';

// The sections of ../ce, with the page of each Pro feature in place of its preview.
const PRO_PAGES: Record<string, SettingsSection['Component']> = {
  forms: FormsPage,
  workflows: WorkflowsPage,
};

// The reports page after the dashboards in the project's side menu, for whoever may read them.
const REPORTS: SettingsSection = {
  slug: 'reports',
  icon: ChartNoAxesColumn,
  resource: 'dashboards',
  group: 'work',
  after: 'dashboards',
  Component: ReportsPage,
};

export default function useProjectSettingsSections(
  project: ProjectDetail | null,
  core: SettingsSection[],
): SettingsSection[] {
  return [...useCoreSections(project, core), REPORTS].map((section) =>
    PRO_PAGES[section.slug] ? { ...section, Component: PRO_PAGES[section.slug] } : section,
  );
}
