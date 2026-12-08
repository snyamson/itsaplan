'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useShell } from '@/context/shellContext';
import { useSettingsSectionText } from '@/hooks/useSectionLabels';
import FormsList from './FormsList';
import RequestQueue from './RequestQueue';

export default function FormsPage() {
  const t = useTranslations('pro.forms');
  const text = useSettingsSectionText()('forms');
  const { project } = useShell();
  const [tab, setTab] = useState('requests');
  const [creating, setCreating] = useState(false);
  if (!project) return null;
  const projectKey = project.project.ref;
  return (
    <SectionPageView
      title={text.label}
      description={text.description}
      wide
      actions={
        tab === 'forms' ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            {t('new')}
          </Button>
        ) : null
      }
    >
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList>
          <TabsTrigger value="requests">{t('requests')}</TabsTrigger>
          <TabsTrigger value="forms">{t('forms')}</TabsTrigger>
        </TabsList>
        <TabsContent value="requests">
          <RequestQueue projectKey={projectKey} />
        </TabsContent>
        <TabsContent value="forms">
          <FormsList
            projectKey={projectKey}
            creating={creating}
            onCreated={() => setCreating(false)}
          />
        </TabsContent>
      </Tabs>
    </SectionPageView>
  );
}
