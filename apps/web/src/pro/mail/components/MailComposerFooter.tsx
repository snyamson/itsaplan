import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import MailAttachButton from './MailAttachButton';
import MailReminderMenu from './MailReminderMenu';
import MailSaveTemplateForm from './MailSaveTemplateForm';
import MailScheduleForm from './MailScheduleForm';
import MailSendButton from './MailSendButton';
import MailTemplateMenu from './MailTemplateMenu';

// The buttons under a message: send (or send later), attach, saved replies, a reminder, discard.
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
  const [form, setForm] = useState<'schedule' | 'template' | null>(null);
  return (
    <footer className="shrink-0 border-t bg-muted/30 pt-3">
      {form === 'schedule' && (
        <MailScheduleForm
          disabled={busy || cannotSend}
          onSchedule={onSend}
          onCancel={() => setForm(null)}
        />
      )}
      {form === 'template' && <MailSaveTemplateForm text={text} onDone={() => setForm(null)} />}
      <div className="flex items-center gap-1 px-5 pb-3">
        <MailSendButton
          disabled={busy || cannotSend}
          onSend={onSend}
          onPick={() => setForm('schedule')}
        />
        <MailAttachButton busy={busy} onAttach={onAttach} />
        <MailTemplateMenu
          disabled={busy}
          canSave={!!text.trim()}
          onInsert={onInsert}
          onSave={() => setForm('template')}
        />
        <MailReminderMenu value={followUp} disabled={busy} onChange={onFollowUp} />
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
    </footer>
  );
}
