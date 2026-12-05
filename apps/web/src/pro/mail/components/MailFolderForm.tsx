import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateMailFolder } from '../services/mail.service';

export default function MailFolderForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations('pro.mail');
  const [name, setName] = useState('');
  const create = useCreateMailFolder();
  return (
    <form
      className="flex shrink-0 gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(name.trim(), { onSuccess: onDone });
      }}
    >
      <Input
        autoFocus
        required
        maxLength={80}
        aria-label={t('folderName')}
        placeholder={t('folderName')}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && onDone()}
      />
      <Button type="submit" size="sm" disabled={create.isPending || !name.trim()}>
        {t('create')}
      </Button>
    </form>
  );
}
