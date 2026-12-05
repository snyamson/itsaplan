import { useTranslations } from 'next-intl';
import SectionPageView from '@/components/common/page/SectionPageView';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { MailStatus } from '../services/mail.service';
import MailConnectForm from './MailConnectForm';

// What stands in for the mailbox while there is none to show.
export default function MailNotice({
  status,
  failed,
  onRetry,
}: {
  status: MailStatus | undefined;
  failed: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations('pro.mail');
  const notSetUp = status && !status.configured;
  const unlinked = status?.configured && !status.linked;
  const unavailable = failed || (status?.linked && !status.reachable);
  const description = notSetUp
    ? t('notSetUp')
    : unlinked
      ? t('connectHint')
      : unavailable
        ? t('unavailable')
        : '';

  return (
    <SectionPageView title={t('title')} description={description} wide>
      {unlinked ? (
        <MailConnectForm />
      ) : unavailable ? (
        <Button variant="outline" className="self-start" onClick={onRetry}>
          {t('retry')}
        </Button>
      ) : notSetUp ? null : (
        <Skeleton className="h-64 w-full" />
      )}
    </SectionPageView>
  );
}
