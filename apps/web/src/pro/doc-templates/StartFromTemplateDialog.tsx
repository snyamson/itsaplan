'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import Modal from '@/components/common/overlay/Modal';
import { Button } from '@/components/ui/button';
import { useCurrentWorkspace } from '@/hooks/useCurrentWorkspace';
import type { DocumentActionDialogProps } from '@/utils/documentExtensions';
import { getTemplate, useTemplatesQuery } from './templates.service';

// Fills the empty page with the page template picked.
export default function StartFromTemplateDialog({ editor, onClose }: DocumentActionDialogProps) {
  const t = useTranslations('pro.templates');
  const { data } = useTemplatesQuery(useCurrentWorkspace()?.id);
  const [busy, setBusy] = useState(false);
  const pages = data?.items.filter((one) => one.kind === 'page') ?? [];

  async function pick(id: number) {
    setBusy(true);
    try {
      const { content } = await getTemplate(id);
      editor?.chain().focus().setContent(content).run();
      onClose();
    } catch {
      toast.error(t('loadFailed'));
      setBusy(false);
    }
  }

  return (
    <Modal title={t('startFrom')} onClose={onClose}>
      {data && pages.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('noPages')}</p>
      )}
      <ul className="flex max-h-80 flex-col overflow-y-auto">
        {pages.map((one) => (
          <li key={one.id}>
            <Button
              variant="ghost"
              disabled={busy}
              className="w-full justify-start"
              onClick={() => void pick(one.id)}
            >
              <span dir="auto" className="truncate">
                {one.name}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
