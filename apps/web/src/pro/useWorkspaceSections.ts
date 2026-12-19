'use client';

import { ChartColumn } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { WorkspaceSummary } from '@/lib/api/endpoints/workspaces';
import type { WorkspaceSection } from '@/features/teams/types/workspaceSection';
import WorkspacePortalSection from './forms/WorkspacePortalSection';
import WorkspaceScimSection from './scim/WorkspaceScimSection';
import WorkspaceSsoSection from './sso/WorkspaceSsoSection';
import coreSections from '../ce/useWorkspaceSections';
import WorkspaceAuditLogSection from './audit-log/WorkspaceAuditLogSection';
import WorkspaceBudgetsSection from './budgets/WorkspaceBudgetsSection';
import WorkspaceDashboardSection from './dashboard/WorkspaceDashboardSection';
import WorkspaceEmailDomainsSection from './email-domains/WorkspaceEmailDomainsSection';
import WorkspaceReportsSection from './reports/WorkspaceReportsSection';

// The sections of ../ce, with the page of each Pro feature in place of its preview.
const PRO_PAGES: Record<string, WorkspaceSection['Component']> = {
  'agent-budgets': WorkspaceBudgetsSection,
  'audit-log': WorkspaceAuditLogSection,
  dashboard: WorkspaceDashboardSection,
  'email-domains': WorkspaceEmailDomainsSection,
  portal: WorkspacePortalSection,
  scim: WorkspaceScimSection,
  sso: WorkspaceSsoSection,
};

export default function useWorkspaceSections(
  workspace: WorkspaceSummary,
  core: WorkspaceSection[],
): WorkspaceSection[] {
  const withPreviews = coreSections(workspace, core);
  const t = useTranslations('pro.reports');
  const sections = withPreviews.map((section) =>
    PRO_PAGES[section.id] ? { ...section, Component: PRO_PAGES[section.id] } : section,
  );
  const at = sections.findIndex((section) => section.id === 'dashboard') + 1;
  return [
    ...sections.slice(0, at),
    {
      id: 'reports',
      label: t('workspaceTitle'),
      icon: ChartColumn,
      group: 'overview',
      Component: WorkspaceReportsSection,
    },
    ...sections.slice(at),
  ];
}
