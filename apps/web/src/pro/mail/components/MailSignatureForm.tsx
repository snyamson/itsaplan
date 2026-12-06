import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { signatureText } from '../utils/mailSignature';

export default function MailSignatureForm({
  signature,
  saving,
  onSave,
}: {
  signature: string | null;
  saving: boolean;
  onSave: (text: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const [text, setText] = useState(signatureText(signature));
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(text);
      }}
    >
      <label className="block space-y-1 text-sm">
        <span>{t('signature')}</span>
        <Textarea
          name="signature"
          dir="auto"
          maxLength={10_000}
          className="min-h-32"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <span className="text-xs text-muted-foreground">{t('signatureHint')}</span>
      </label>
      <Button type="submit" disabled={saving}>
        {t('save')}
      </Button>
    </form>
  );
}
