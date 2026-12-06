import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateTemplate } from '../services/mailExtras.service';

// Names the message and keeps its text as a saved reply.
export default function MailSaveTemplateForm({
  text,
  onDone,
}: {
  text: string;
  onDone: () => void;
}) {
  const t = useTranslations('pro.mail');
  const [title, setTitle] = useState('');
  const create = useCreateTemplate();
  return (
    <form
      className="flex flex-wrap items-center gap-2 px-5 pb-3"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate({ title: title.trim(), text }, { onSuccess: onDone });
      }}
    >
      <Input
        name="templateTitle"
        required
        autoFocus
        maxLength={200}
        className="w-64"
        aria-label={t('templateTitle')}
        placeholder={t('templateTitle')}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <Button type="submit" disabled={create.isPending || !title.trim()}>
        {t('save')}
      </Button>
      <Button type="button" variant="ghost" onClick={onDone}>
        {t('cancel')}
      </Button>
    </form>
  );
}
