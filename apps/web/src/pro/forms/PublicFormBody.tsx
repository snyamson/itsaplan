'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import PublicFiles from './PublicFiles';
import PublicQuestion from './PublicQuestion';
import type { FormField } from './forms.service';
import { useSendRequest } from './public.service';

export default function PublicFormBody({
  slug,
  fields,
  onSent,
}: {
  slug: string;
  fields: FormField[];
  onSent: (token: string) => void;
}) {
  const t = useTranslations('pro.forms');
  const preview = useTranslations('sections.previews.forms');
  const send = useSendRequest(slug);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<File[]>([]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set('answers', JSON.stringify(answers));
    for (const file of files) data.append('files', file);
    send.mutate(data, { onSuccess: ({ token }) => onSent(token) });
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="space-y-2">
        <Label htmlFor="name">{preview('name')}</Label>
        <Input id="name" name="name" dir="auto" required maxLength={100} autoComplete="name" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{preview('email')}</Label>
        <Input id="email" name="email" type="email" dir="ltr" required maxLength={254} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="subject">{t('subject')}</Label>
        <Input id="subject" name="subject" dir="auto" required maxLength={200} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="message">{t('message')}</Label>
        <Textarea id="message" name="message" dir="auto" required maxLength={5000} rows={5} />
      </div>
      {fields.map((field) => (
        <PublicQuestion
          key={field.id}
          field={field}
          value={answers[field.id] ?? ''}
          onChange={(value) => setAnswers((current) => ({ ...current, [field.id]: value }))}
        />
      ))}
      <PublicFiles files={files} onChange={setFiles} />
      {/* People do not see this field; a program that fills it in is dropped. */}
      <input
        name="hp_field"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
      />
      <Button type="submit" disabled={send.isPending}>
        {t('send')}
      </Button>
    </form>
  );
}
