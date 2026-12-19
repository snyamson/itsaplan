'use client';

import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import TemplateRow from './TemplateRow';
import { useImportTemplate, type DocumentTemplate, type TemplateKind } from './templates.service';

// The templates of one kind, with a way to make one from a file for those who may change them.
export default function TemplateGroup({
  workspaceId,
  kind,
  title,
  templates,
  canChange,
}: {
  workspaceId: number;
  kind: TemplateKind;
  title: string;
  templates: DocumentTemplate[];
  canChange: boolean;
}) {
  const t = useTranslations('pro.templates');
  const input = useRef<HTMLInputElement>(null);
  const upload = useImportTemplate(workspaceId);
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {canChange && (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => input.current?.click()}
            >
              <Upload />
              {t('fromFile')}
            </Button>
            <input
              ref={input}
              type="file"
              hidden
              accept=".md,.markdown,.txt,.docx,.pdf"
              aria-label={t('fromFile')}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                upload.mutate(
                  { kind, file },
                  { onError: (error) => toast.error(error.message || t('importFailed')) },
                );
              }}
            />
          </>
        )}
      </div>
      {templates.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('none')}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {templates.map((template) => (
            <TemplateRow
              key={template.id}
              workspaceId={workspaceId}
              template={template}
              canChange={canChange}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
