import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MailAttachButton from './MailAttachButton';
import MailSchedule from './MailSchedule';
import MailTemplatePicker from './MailTemplatePicker';

export default function MailComposerFooter({
  text,
  busy,
  cannotSend,
  followUp,
  onFollowUp,
  onInsert,
  onAttach,
  onSend,
  onDiscard,
}: {
  text: string;
  busy: boolean;
  cannotSend: boolean;
  followUp: number | null;
  onFollowUp: (days: number | null) => void;
  onInsert: (template: string) => void;
  onAttach: (files: File[]) => void;
  onSend: (scheduledAt?: string) => void;
  onDiscard: () => void;
}) {
  const t = useTranslations('pro.mail');
  return (
    <footer className="space-y-3 border-t bg-muted/30 px-5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" className="px-8" disabled={busy || cannotSend} onClick={() => onSend()}>
          {t('send')}
        </Button>
        <MailSchedule disabled={busy || cannotSend} onSchedule={onSend} />
        <MailAttachButton busy={busy} onAttach={onAttach} />
        <MailTemplatePicker text={text} disabled={busy} onInsert={onInsert} />
        <Button
          variant="ghost"
          size="icon"
          className="ms-auto text-muted-foreground"
          title={t('discard')}
          aria-label={t('discard')}
          disabled={busy}
          onClick={onDiscard}
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {t('remindAfter')}
        <select
          name="followUp"
          value={followUp ?? ''}
          disabled={busy}
          onChange={(event) => onFollowUp(event.target.value ? Number(event.target.value) : null)}
          className="h-8 rounded-md border bg-background px-2 text-sm text-foreground"
        >
          <option value="">{t('remindNone')}</option>
          {[1, 3, 7].map((days) => (
            <option key={days} value={days}>
              {days}
            </option>
          ))}
        </select>
      </label>
    </footer>
  );
}
