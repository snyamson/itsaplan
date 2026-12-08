'use client';

import { useTranslations } from 'next-intl';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import RequestBody from './RequestBody';
import RequestDecisions from './RequestDecisions';
import RequestFiles from './RequestFiles';
import RequestReply from './RequestReply';
import { useRequestQuery } from './forms.service';

export default function RequestSheet({
  projectKey,
  requestId,
  onClose,
}: {
  projectKey: string;
  requestId: number;
  onClose: () => void;
}) {
  const t = useTranslations('pro.forms');
  const { data } = useRequestQuery(projectKey, requestId);
  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle dir="auto">{data?.subject ?? t('requests')}</SheetTitle>
        </SheetHeader>
        {!data ? (
          <Skeleton className="mx-4 h-40" />
        ) : (
          <div className="space-y-4 px-4 pb-4">
            <p className="text-xs text-muted-foreground">
              <span dir="auto">{data.name}</span> · <span dir="ltr">{data.email}</span>
              {data.form && <span dir="auto"> · {data.form}</span>}
            </p>
            <RequestDecisions projectKey={projectKey} request={data} />
            <RequestFiles projectKey={projectKey} requestId={data.id} files={data.files} />
            <RequestBody message={data.message} answers={data.answers} messages={data.messages} />
            <RequestReply projectKey={projectKey} requestId={data.id} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
