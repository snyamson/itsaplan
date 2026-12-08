'use client';

import { Code, Link, Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PublicForm } from './forms.service';

export default function FormRow({
  form,
  onEdit,
  onDelete,
}: {
  form: PublicForm;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations('pro.forms');
  const tCommon = useTranslations('common');

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(tCommon('copied'));
    } catch {
      toast.error(tCommon('genericError'));
    }
  }

  const link = () => `${window.location.origin}/p/forms/${form.slug}`;
  const embed = () =>
    `<iframe src="${link()}" style="width:100%;height:640px;border:0" loading="lazy"></iframe>`;
  const actions = [
    { label: t('copyLink'), Icon: Link, run: () => void copy(link()) },
    { label: t('copyEmbed'), Icon: Code, run: () => void copy(embed()) },
    { label: tCommon('edit'), Icon: Pencil, run: onEdit },
    { label: tCommon('delete'), Icon: Trash2, run: onDelete },
  ];
  return (
    <div className="flex items-center gap-1 p-4">
      <span dir="auto" className="min-w-0 flex-1 truncate text-sm font-medium">
        {form.name}
      </span>
      {!form.active && <Badge variant="secondary">{t('paused')}</Badge>}
      {actions.map(({ label, Icon, run }) => (
        <Button key={label} variant="ghost" size="icon" title={label} onClick={run}>
          <Icon className="size-4" />
        </Button>
      ))}
    </div>
  );
}
