'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useShell } from '@/context/shellContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useAgentDirectory } from '@/hooks/useProjectAgents';
import { useSettingsSectionText } from '@/hooks/useSectionLabels';
import WorkflowList from './WorkflowList';
import WorkflowRunsList from './WorkflowRunsList';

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
      <Tabs defaultValue="workflows">
        <TabsList>
          <TabsTrigger value="workflows">{t('tabWorkflows')}</TabsTrigger>
          <TabsTrigger value="runs">{t('tabRuns')}</TabsTrigger>
        </TabsList>
        <TabsContent value="workflows" className="pt-4">
          <WorkflowList
            projectKey={project.project.ref}
            agents={agents}
            creating={creating}
            onCreated={() => setCreating(false)}
          />
        </TabsContent>
        <TabsContent value="runs" className="pt-4">
          <WorkflowRunsList scope={{ projectIds: [project.project.id] }} showProject={false} />
        </TabsContent>
      </Tabs>
    </SectionPageView>
  );
}
