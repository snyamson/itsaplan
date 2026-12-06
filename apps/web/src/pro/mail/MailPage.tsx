'use client';

import { useTranslations } from 'next-intl';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import MailNotice from './components/MailNotice';
import MailScreen from './components/MailScreen';
import { useMailFolders, useMailStatus } from './services/mail.service';

export default function MailPage() {
  const t = useTranslations('pro.mail');
  useDocumentTitle(t('title'));
  const status = useMailStatus();
  const ready = !!status.data?.configured && !!status.data.linked && status.data.reachable;
  const folders = useMailFolders(ready);

  // Once the mailbox has shown, an outage is said above it: taking it away would also take
  // whatever is being written.
  if (folders.data && status.data?.linked) {
    return (
      <>
        {!ready && (
          <p role="status" className="border-b px-3 py-2 text-sm text-destructive">
            {t('unavailable')}
          </p>
        )}
        <MailScreen address={folders.data.address} folders={folders.data.folders} />
      </>
    );
  }
  return (
    <MailNotice
      status={status.data}
      failed={status.isError || folders.isError}
      onRetry={() => void Promise.all([status.refetch(), folders.refetch()])}
    />
  );
}
