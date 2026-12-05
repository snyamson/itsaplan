import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLinkMail } from '../services/mail.service';

export default function MailConnectForm() {
  const t = useTranslations('pro.mail');
  const [email, setEmail] = useState('');
  const link = useLinkMail();

  return (
    <form
      className="flex max-w-md gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        link.mutate(email.trim());
      }}
    >
      <Input
        type="email"
        required
        dir="ltr"
        aria-label={t('address')}
        placeholder={t('address')}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" disabled={link.isPending}>
        {t('connect')}
      </Button>
    </form>
  );
}
