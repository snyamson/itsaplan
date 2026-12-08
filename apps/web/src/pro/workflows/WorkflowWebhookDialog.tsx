'use client';

import { useTranslations } from 'next-intl';
import CopyButton from '@/components/common/CopyButton';
import Modal from '@/components/common/overlay/Modal';

export default function WorkflowWebhookDialog({
  url,
  onClose,
}: {
  url: string;
  onClose: () => void;
}) {
  const t = useTranslations('pro.workflows');
  return (
    <Modal title={t('webhookTitle')} description={t('webhookOnce')} onClose={onClose} wide>
      <div className="flex items-center gap-2 rounded-md border bg-muted/40 p-2">
        <code dir="ltr" className="min-w-0 flex-1 text-xs break-all">
          {url}
        </code>
        <CopyButton text={url} />
      </div>
    </Modal>
  );
}
