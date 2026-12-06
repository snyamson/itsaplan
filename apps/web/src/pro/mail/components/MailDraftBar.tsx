import { useTranslations } from 'next-intl';
import { PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MailMessage } from '../services/mail.service';
import MailConfirmButton from './MailConfirmButton';

// A draft of yours is not part of the conversation: it waits at the end to be finished or dropped.
export default function MailDraftBar({
  drafts,
  onEdit,
  onDiscard,
}: {
  drafts: Pick<MailMessage, 'id' | 'preview'>[];
  onEdit: (id: string) => void;
  onDiscard: (id: string) => void;
}) {
  const t = useTranslations('pro.mail');
  if (!drafts.length) return null;
  return (
    <div className="rounded-lg border border-dashed bg-muted/30 p-3">
      <p className="px-1 pb-2 text-sm font-medium">{t('draftWaiting')}</p>
      <ul className="space-y-1">
        {drafts.map((draft) => (
          <li key={draft.id} className="flex items-center gap-2">
            <Button size="sm" onClick={() => onEdit(draft.id)}>
              <PenLine aria-hidden />
              {t('continueDraft')}
            </Button>
            <span dir="auto" className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
              {draft.preview}
            </span>
            <MailConfirmButton confirm={t('confirmRemove')} onConfirm={() => onDiscard(draft.id)}>
              {t('discard')}
            </MailConfirmButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
