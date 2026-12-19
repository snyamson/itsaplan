import type { GodSection } from '@/utils/godSections';
import { Bot, Wrench } from 'lucide-react';
import coreGodSections from '../ce/godSections';
import GodAuditLogSection from './audit-log/GodAuditLogSection';
import CustomToolsPage from './custom-tools/CustomToolsPage';
import ClaudeCodePage from './claude-code/ClaudeCodePage';

// The god mode sections of ../ce, with the page of each Pro feature in place of its
// preview.
const PRO_PAGES: Record<string, GodSection['Component']> = {
  'audit-log': GodAuditLogSection,
};

export default function godSections(core: GodSection[]): GodSection[] {
  const sections = coreGodSections(core).map((section) =>
    PRO_PAGES[section.slug] ? { ...section, Component: PRO_PAGES[section.slug] } : section,
  );
  return [
    ...sections,
    { slug: 'custom-tools', group: 'instance', icon: Wrench, Component: CustomToolsPage },
    {
      slug: 'claude-code',
      group: 'instance',
      icon: Bot,
      integration: true,
      Component: ClaudeCodePage,
    },
  ];
}
