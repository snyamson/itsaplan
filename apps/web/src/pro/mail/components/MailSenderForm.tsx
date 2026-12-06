import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// The name that goes with the address on mail you send.
export default function MailSenderForm({
  address,
  displayName,
  saving,
  onSave,
}: {
  address: string;
  displayName: string | null;
  saving: boolean;
  onSave: (name: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const [name, setName] = useState(displayName ?? '');
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(name.trim());
      }}
    >
      <p dir="ltr" className="text-sm text-muted-foreground">
        {address}
      </p>
      <label className="block max-w-sm space-y-1 text-sm">
        <span>{t('senderName')}</span>
        <Input
          name="displayName"
          dir="auto"
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <Button type="submit" disabled={saving}>
        {t('save')}
      </Button>
    </form>
  );
}
