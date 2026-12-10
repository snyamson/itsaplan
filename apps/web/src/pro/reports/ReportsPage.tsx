'use client';

import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useShell } from '@/context/shellContext';
import { useSettingsSectionText } from '@/hooks/useSectionLabels';
import { useProjectFeatures } from '@/hooks/useProjectFeatures';
import CyclesVelocity from '@/features/cycles/components/list/CyclesVelocity';
import ReportsOverview from './ReportsOverview';
import ReportsTime from './ReportsTime';
import ReportsWorkload from './ReportsWorkload';

export default function ReportsPage() {
  const t = useTranslations('pro.reports');
  const text = useSettingsSectionText()('reports');
  const { project } = useShell();
  const features = useProjectFeatures();
  if (!project) return null;
  const projectKey = project.project.ref;
  return (
    <SectionPageView title={text.label} description={text.description} wide>
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">{t('overview')}</TabsTrigger>
          <TabsTrigger value="workload">{t('workload')}</TabsTrigger>
          {features.cycles && <TabsTrigger value="cycles">{t('cycles')}</TabsTrigger>}
          <TabsTrigger value="time">{t('time')}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <ReportsOverview projectKey={projectKey} />
        </TabsContent>
        <TabsContent value="workload" className="pt-4">
          <ReportsWorkload projectKey={projectKey} />
        </TabsContent>
        {features.cycles && (
          <TabsContent value="cycles" className="pt-4">
            <CyclesVelocity projectKey={projectKey} />
          </TabsContent>
        )}
        <TabsContent value="time" className="pt-4">
          <ReportsTime projectKey={projectKey} />
        </TabsContent>
      </Tabs>
    </SectionPageView>
  );
}
