'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Button } from '@/components/ui/button';
import { useShell } from '@/context/shellContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useAgentDirectory } from '@/hooks/useProjectAgents';
import { useSettingsSectionText } from '@/hooks/useSectionLabels';
import WorkflowList from './WorkflowList';

export default function WorkflowsPage() {
  const t = useTranslations('pro.workflows');
  const text = useSettingsSectionText()('workflows');
  const { project } = useShell();
  const { can } = usePermissions();
  const agents = useAgentDirectory().data;
  const [creating, setCreating] = useState(false);
  if (!project) return null;
  return (
    <SectionPageView
      title={text.label}
      description={text.description}
      wide
      actions={
        agents?.length && can('agent_schedules', 'create') ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            {t('new')}
          </Button>
        ) : null
      }
    >
      <WorkflowList
        projectKey={project.project.ref}
        agents={agents}
        creating={creating}
        onCreated={() => setCreating(false)}
      />
    </SectionPageView>
  );
}
