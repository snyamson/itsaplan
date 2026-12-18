'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import IssuePickerDialog from '@/components/common/overlay/IssuePickerDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useWorkspaceSlug } from '@/hooks/useWorkspaceSlug';
import { issuePath } from '@/utils/paths';
import RequestSnooze from './RequestSnooze';
import { useDecide, type Decision, type RequestDetail } from './forms.service';

export default function RequestDecisions({
  projectKey,
  request,
}: {
  projectKey: string;
  request: RequestDetail;
}) {
  const t = useTranslations('pro.forms');
  const dock = useTranslations('sections.previews.forms.dock');
  const ws = useWorkspaceSlug();
  const decide = useDecide(projectKey, request.id);
  const [merging, setMerging] = useState(false);
  const run = (decision: Decision) =>
    decide.mutate(decision, { onSuccess: () => toast.success(t('saved')) });

  const open = request.status === 'waiting' || request.status === 'in_progress';
  if (!open) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Badge variant="secondary">{t(`status.${request.status}`)}</Badge>
        {request.issueNumber !== null && (
          <Link href={issuePath(ws, projectKey, request.issueNumber)} className="hover:underline">
            {t('openIssue')}
          </Link>
        )}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {request.status === 'waiting' && (
        <Button
          size="sm"
          variant="outline"
          disabled={decide.isPending}
          onClick={() => run({ action: 'start' })}
        >
          {dock('start')}
        </Button>
      )}
      <Button size="sm" disabled={decide.isPending} onClick={() => run({ action: 'accept' })}>
        {dock('accept')}
      </Button>
      <Button size="sm" variant="outline" onClick={() => setMerging(true)}>
        {dock('merge')}
      </Button>
      {request.status === 'waiting' && (
        <RequestSnooze snoozedUntil={request.snoozedUntil} onSnooze={run} />
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={decide.isPending}
        onClick={() => run({ action: 'decline' })}
      >
        {dock('decline')}
      </Button>
      {merging && (
        <IssuePickerDialog
          projectKey={projectKey}
          title={dock('merge')}
          prompt={t('mergeInto')}
          onPick={(hit) => {
            setMerging(false);
            run({ action: 'merge', issueId: hit.id });
          }}
          onClose={() => setMerging(false)}
        />
      )}
    </div>
  );
}
