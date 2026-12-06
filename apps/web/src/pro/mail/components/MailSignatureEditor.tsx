import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { MailSignature } from '../services/mailSignatures.service';
import MailConfirmButton from './MailConfirmButton';
import MailEditor from './MailEditor';
import MailFormatToolbar from './MailFormatToolbar';

// One signature: its name, and its text written like a message, with pictures by web address.
// The parent gives it a key per signature, so each one starts from its own saved text.
export default function MailSignatureEditor({
  signature,
  saving,
  onSave,
  onRemove,
}: {
  signature: MailSignature;
  saving: boolean;
  onSave: (name: string, html: string) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('pro.mail');
  const [name, setName] = useState(signature.name);
  const [html, setHtml] = useState(signature.html);
  const [editor, setEditor] = useState<Editor | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name.trim(), html);
      }}
    >
      <Input
        name="signatureName"
        dir="auto"
        maxLength={100}
        className="max-w-sm"
        aria-label={t('signatureName')}
        placeholder={t('signatureName')}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <div className="overflow-hidden rounded-lg border">
        <MailFormatToolbar editor={editor} disabled={saving} />
        <div className="border-t">
          <MailEditor
            initialHtml={signature.html}
            label={t('signature')}
            disabled={saving}
            onEditor={setEditor}
            onChange={(next) => setHtml(next)}
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={saving || !name.trim()}>
          {t('save')}
        </Button>
        <MailConfirmButton confirm={t('confirmRemove')} onConfirm={onRemove}>
          {t('deleteSignature')}
        </MailConfirmButton>
      </div>
    </form>
  );
}
