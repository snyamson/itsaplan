import { useTranslations } from 'next-intl';
import type { MailSignatureList } from '../services/mailSignatures.service';
import MailSelect from './MailSelect';

// Which signature goes into a new message, and which into a reply or a forward.
export default function MailSignatureDefaults({
  list,
  onChange,
}: {
  list: MailSignatureList;
  onChange: (choice: { newId: string | null; replyId: string | null }) => void;
}) {
  const t = useTranslations('pro.mail');
  const options = [
    ['', t('noSignature')] as const,
    ...list.signatures.map((signature) => [signature.id, signature.name] as const),
  ];
  return (
    <div className="space-y-3 text-sm">
      <label className="flex flex-wrap items-center gap-3">
        <span className="w-48">{t('signatureForNew')}</span>
        <MailSelect
          name="signatureForNew"
          value={list.newId ?? ''}
          options={options}
          onChange={(id) => onChange({ newId: id || null, replyId: list.replyId })}
        />
      </label>
      <label className="flex flex-wrap items-center gap-3">
        <span className="w-48">{t('signatureForReplies')}</span>
        <MailSelect
          name="signatureForReplies"
          value={list.replyId ?? ''}
          options={options}
          onChange={(id) => onChange({ newId: list.newId, replyId: id || null })}
        />
      </label>
    </div>
  );
}
