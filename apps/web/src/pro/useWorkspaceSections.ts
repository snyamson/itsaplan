'use client';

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
  return coreSections(workspace, core).map((section) =>
    PRO_PAGES[section.id] ? { ...section, Component: PRO_PAGES[section.id] } : section,
  );
}
