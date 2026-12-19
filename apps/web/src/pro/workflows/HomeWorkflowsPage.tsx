'use client';

import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import { useSettingsSectionText } from '@/hooks/useSectionLabels';
import WorkflowRunsList from './WorkflowRunsList';
import WorkflowsOverviewList from './WorkflowsOverviewList';

// The workflows of every project of the workspace the person reads them in, and their runs.
export default function HomeWorkflowsPage() {
  const t = useTranslations('pro.workflows');
  const text = useSettingsSectionText()('workflows');
  const workspaceId = useCurrentWorkspace()?.id;
  if (!workspaceId) return null;
  const scope = { workspaceId };
  return (
    <SectionPageView title={text.label} description={text.description} wide>
      <Tabs defaultValue="workflows">
        <TabsList>
          <TabsTrigger value="workflows">{t('tabWorkflows')}</TabsTrigger>
          <TabsTrigger value="runs">{t('tabRuns')}</TabsTrigger>
        </TabsList>
        <TabsContent value="workflows" className="pt-4">
          <WorkflowsOverviewList scope={scope} />
        </TabsContent>
        <TabsContent value="runs" className="pt-4">
          <WorkflowRunsList scope={scope} showProject />
        </TabsContent>
      </Tabs>
    </SectionPageView>
  );
}
