import { useState } from 'react';
import { BookmarkPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateTemplate, useMailTemplates } from '../services/mailExtras.service';

// Saved replies go into the message; the message can be saved as one.
export default function MailTemplatePicker({
  text,
  disabled,
  onInsert,
}: {
  text: string;
  disabled: boolean;
  onInsert: (text: string) => void;
}) {
  const t = useTranslations('pro.mail');
  const templates = useMailTemplates();
  const create = useCreateTemplate();
  const [naming, setNaming] = useState(false);
  const [title, setTitle] = useState('');

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!!templates.data?.length && (
        <select
          name="template"
          aria-label={t('insertTemplate')}
          value=""
          disabled={disabled}
          onChange={(event) => {
            const chosen = templates.data.find((template) => template.id === event.target.value);
            if (chosen) onInsert(chosen.text);
          }}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          <option value="" disabled>
            {t('insertTemplate')}
          </option>
          {templates.data.map((template) => (
            <option key={template.id} value={template.id}>
              {template.title}
            </option>
          ))}
        </select>
      )}
      {naming ? (
        <form
          className="flex gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(
              { title: title.trim(), text },
              {
                onSuccess: () => {
                  setNaming(false);
                  setTitle('');
                },
              },
            );
          }}
        >
          <Input
            name="templateTitle"
            required
            maxLength={200}
            aria-label={t('templateTitle')}
            placeholder={t('templateTitle')}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit" size="sm" disabled={create.isPending || !title.trim()}>
            {t('save')}
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          title={t('saveTemplate')}
          aria-label={t('saveTemplate')}
          disabled={disabled || !text.trim()}
          onClick={() => setNaming(true)}
        >
          <BookmarkPlus aria-hidden />
        </Button>
      )}
    </div>
  );
}
