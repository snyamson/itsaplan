import { useTranslations } from 'next-intl';
import type { MailFile } from '../services/mail.service';
import MailAttachment from './MailAttachment';

export default function MailAttachments({ files }: { files: MailFile[] }) {
  const t = useTranslations('pro.mail');
  if (!files.length) return null;
  return (
    <ul aria-label={t('attach')} className="flex flex-wrap gap-2">
      {files.map((file) => (
        <MailAttachment key={file.blobId} file={file} />
      ))}
    </ul>
  );
}
