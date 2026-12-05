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

  if (ready && folders.data) {
    return <MailScreen address={folders.data.address} folders={folders.data.folders} />;
  }
  return (
    <MailNotice
      status={status.data}
      failed={status.isError || folders.isError}
      onRetry={() => void Promise.all([status.refetch(), folders.refetch()])}
    />
  );
}
