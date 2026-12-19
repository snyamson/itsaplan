'use client';

import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import ConfirmDialog from '@/components/common/overlay/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useDeleteTemplate, useRenameTemplate, type DocumentTemplate } from './templates.service';

export default function TemplateRow({
  workspaceId,
  template,
  canChange,
}: {
  workspaceId: number;
  template: DocumentTemplate;
  canChange: boolean;
}) {
  const t = useTranslations('pro.templates');
  const tCommon = useTranslations('common');
  const rename = useRenameTemplate(workspaceId);
  const remove = useDeleteTemplate(workspaceId);
  const [name, setName] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const save = async () => {
    const next = name?.trim();
    setName(null);
    if (next && next !== template.name) await rename.mutateAsync({ id: template.id, name: next });
  };
  return (
    <li className="flex items-center gap-2 py-2">
      {name === null ? (
        <span dir="auto" className="min-w-0 flex-1 truncate text-sm">
          {template.name}
        </span>
      ) : (
        <Input
          autoFocus
          dir="auto"
          maxLength={120}
          aria-label={t('name')}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void save();
            if (event.key === 'Escape') setName(null);
          }}
          className="h-8 flex-1"
        />
      )}
      {canChange && (
        <>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('rename')}
            onClick={() => setName(template.name)}
          >
            <Pencil />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={tCommon('delete')}
            onClick={() => setDeleting(true)}
          >
            <Trash2 />
          </Button>
        </>
      )}
      {deleting && (
        <ConfirmDialog
          title={template.name}
          confirmLabel={tCommon('delete')}
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await remove.mutateAsync(template.id);
            setDeleting(false);
          }}
        />
      )}
    </li>
  );
}
