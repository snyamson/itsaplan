import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailSettings } from '../services/mailSettings.service';
import { dayEnd, dayOf, dayStart } from '../utils/mailDays';
import { textToHtml } from '../utils/mailText';
import MailEditor from './MailEditor';
import MailFormatToolbar from './MailFormatToolbar';

type AutoReply = MailSettings['mailbox']['autoReply'];

// The vacation reply: on or off, the days it answers, a subject, a message written like any
// mail, and whether it answers only people you know.
export default function MailVacationForm({
  autoReply,
  saving,
  onSave,
}: {
  autoReply: AutoReply;
  saving: boolean;
  onSave: (autoReply: AutoReply) => void;
}) {
  const t = useTranslations('pro.mail');
  const [enabled, setEnabled] = useState(autoReply.enabled);
  const [subject, setSubject] = useState(autoReply.subject);
  const [first, setFirst] = useState(dayOf(autoReply.start));
  const [last, setLast] = useState(dayOf(autoReply.end));
  const [contactsOnly, setContactsOnly] = useState(autoReply.contactsOnly);
  const [message, setMessage] = useState({
    html: autoReply.html ?? textToHtml(autoReply.body),
    text: autoReply.body,
  });
  const [editor, setEditor] = useState<Editor | null>(null);
  const backwards = !!first && !!last && last < first;

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({
          enabled,
          subject,
          body: message.text,
          html: message.html,
          start: dayStart(first),
          end: dayEnd(last),
          contactsOnly,
        });
      }}
    >
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="autoReplyOn"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
        {t('autoReplyOn')}
      </label>
      {enabled && (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label className="space-y-1 text-sm">
              <span>{t('firstDay')}</span>
              <Input
                type="date"
                name="autoReplyStart"
                dir="ltr"
                className="w-44"
                value={first}
                onChange={(event) => setFirst(event.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>{t('lastDay')}</span>
              <Input
                type="date"
                name="autoReplyEnd"
                dir="ltr"
                className="w-44"
                value={last}
                onChange={(event) => setLast(event.target.value)}
              />
            </label>
          </div>
          {backwards && <p className="text-sm text-destructive">{t('lastDayBeforeFirst')}</p>}
          <Input
            name="autoReplySubject"
            dir="auto"
            maxLength={200}
            aria-label={t('autoReplySubject')}
            placeholder={t('autoReplySubject')}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
          <div className="overflow-hidden rounded-lg border">
            <MailFormatToolbar editor={editor} disabled={saving} />
            <div className="border-t">
              <MailEditor
                initialHtml={message.html}
                label={t('autoReplyBody')}
                disabled={saving}
                onEditor={setEditor}
                onChange={(html, text) => setMessage({ html, text })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="autoReplyContactsOnly"
              checked={contactsOnly}
              onChange={(event) => setContactsOnly(event.target.checked)}
            />
            {t('onlyContacts')}
          </label>
        </>
      )}
      <Button type="submit" disabled={saving || backwards}>
        {t('save')}
      </Button>
    </form>
  );
}
