'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import WorkflowStatus from './WorkflowStatus';
import type { WorkflowRunStep as Step } from './workflows.service';

const BOX = 'max-h-64 overflow-auto rounded-md bg-muted/50 p-2 text-xs whitespace-pre-wrap';

export default function WorkflowRunStep({ step }: { step: Step }) {
  const t = useTranslations('pro.workflows');
  const preview = useTranslations('sections.previews.workflows');
  const schedules = useTranslations('settings.schedules');
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
        <ChevronRight className="size-3.5 shrink-0 group-data-[state=open]:rotate-90 rtl:rotate-180" />
        <WorkflowStatus status={step.status} />
        <span className="min-w-0 flex-1 truncate text-start">
          {t('step', { number: step.stepIndex + 1 })}
          {step.agentName && <span dir="auto"> · {step.agentName}</span>}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {preview('tokens')}: {step.tokens}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2 px-2 pt-1 pb-3">
        <p className="text-xs font-medium text-muted-foreground">{preview('got')}</p>
        <pre dir="auto" className={BOX}>
          {step.got}
        </pre>
        <p className="text-xs font-medium text-muted-foreground">{preview('returned')}</p>
        <pre dir="auto" className={BOX}>
          {step.output || schedules('noOutput')}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}
