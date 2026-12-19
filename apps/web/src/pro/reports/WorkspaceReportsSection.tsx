'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import CompareTable from './CompareTable';
import CompareToolbar from './CompareToolbar';
import ReportBlock from './ReportBlock';
import { useComparisonQuery } from './compare.service';
import { teamTotals } from './teamTotals';

// The teams and projects of a workspace side by side over a window, for the issues of one
// source or of all of them.
export default function WorkspaceReportsSection({ workspaceId }: { workspaceId: number }) {
  const t = useTranslations('pro.reports');
  const [days, setDays] = useState(30);
  const [source, setSource] = useState<string | null>(null);
  const { data, isError } = useComparisonQuery(workspaceId, days, source);
  // The sources come from the unfiltered counts, so picking one leaves the others to pick.
  const sources = data?.sources.map((one) => one.source) ?? [];

  return (
    <SectionPageView
      title={t('workspaceTitle')}
      description={t('workspaceDescription')}
      wide
      actions={
        <CompareToolbar
          days={days}
          onDays={setDays}
          source={source}
          onSource={setSource}
          sources={sources}
        />
      }
    >
      {!data && isError && <p className="text-sm text-muted-foreground">{t('loadFailed')}</p>}
      {!data && !isError && <ListSkeleton rows={5} rowClassName="h-12" />}
      {data?.projects.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('noProjects')}</p>
      )}
      {data && data.projects.length > 0 && (
        <div className="flex flex-col gap-8">
          <ReportBlock title={t('byTeam')}>
            <CompareTable
              label={t('team')}
              rows={teamTotals(data.projects).map((team) => ({
                ...team,
                key: String(team.teamId),
                name: team.team,
              }))}
            />
          </ReportBlock>
          <ReportBlock title={t('byProject')}>
            <CompareTable
              label={t('project')}
              rows={data.projects.map((project) => ({
                ...project,
                key: project.ref,
                name: `${project.team} / ${project.name}`,
              }))}
            />
          </ReportBlock>
        </div>
      )}
    </SectionPageView>
  );
}
