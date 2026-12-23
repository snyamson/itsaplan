'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Download, FileCode2, FileText, FileType2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { useInlineDatabases } from '@/cloud';
import {
  createPortableDocumentExport,
  DocumentExportLimitError,
  type DocumentExportFormat,
} from '../../utils/documentExport';
import {
  defaultDocumentPrintOptions,
  printDocumentHtml,
  type DocumentPrintOptions,
} from '../../utils/documentPrint';
import DocumentPrintOptionsFields from '../DocumentPrintOptionsFields';
import { useInlineBlockEmbeds } from '../../hooks/useInlineBlockEmbeds';
import { useDocumentCommentsQuery } from '../../services/documents.service';
import { addCommentsToHtml } from '../../utils/documentPrintComments';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

const formats = [
  { key: 'markdown', icon: FileText },
  { key: 'html', icon: FileCode2 },
  { key: 'pdf', icon: FileType2 },
] as const;

type ExportChoice = (typeof formats)[number]['key'];

export default function DocumentExportDialog({
  projectKey,
  open,
  documentId,
  title,
  icon,
  content,
  richHtml,
  onOpenChange,
}: {
  projectKey: string;
  open: boolean;
  documentId: number;
  title: string;
  icon: string | null;
  content: () => string;
  richHtml: () => string;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('documents');
  const inlineDatabases = useInlineDatabases(projectKey);
  const inlineBlockEmbeds = useInlineBlockEmbeds();
  const [format, setFormat] = useState<ExportChoice>('markdown');
  const [printOptions, setPrintOptions] = useState<DocumentPrintOptions>(
    defaultDocumentPrintOptions,
  );
  const [withComments, setWithComments] = useState(false);
  const { data: comments = [] } = useDocumentCommentsQuery(projectKey, documentId);
  const hasComments = comments.some((comment) => !comment.parentId);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<'generic' | 'limit' | null>(null);
  const downloadLock = useRef(false);

  useEffect(() => {
    if (open) setFailure(null);
  }, [open]);

  const changeOpen = (nextOpen: boolean) => {
    if (downloadLock.current) return;
    onOpenChange(nextOpen);
  };

  const download = async () => {
    if (downloadLock.current) return;
    downloadLock.current = true;
    setPending(true);
    setFailure(null);

    try {
      const includeComments = format === 'pdf' && withComments && hasComments;
      const page = await inlineDatabases(await inlineBlockEmbeds(richHtml(), 'html'), 'html');
      const result = await createPortableDocumentExport({
        title,
        // Live blocks first: a database inside one is then written out too.
        content: await inlineDatabases(await inlineBlockEmbeds(content(), 'markdown'), 'markdown'),
        richHtml: includeComments
          ? addCommentsToHtml(page, comments, {
              title: t('comments.title'),
              resolved: t('comments.resolved'),
              textRemoved: t('comments.textRemoved'),
            })
          : page,
        format: format === 'pdf' ? 'html' : (format satisfies DocumentExportFormat),
        documentId,
        baseUrl: window.location.origin,
      });
      if (format === 'pdf') {
        await printDocumentHtml(await result.blob.text(), printOptions, {
          icon,
          tocLabel: t('tableOfContents'),
        });
        onOpenChange(false);
        return;
      }
      const url = URL.createObjectURL(result.blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = result.filename;
      anchor.hidden = true;
      try {
        window.document.body.append(anchor);
        anchor.click();
      } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      onOpenChange(false);
    } catch (error) {
      setFailure(error instanceof DocumentExportLimitError ? 'limit' : 'generic');
    } finally {
      downloadLock.current = false;
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!pending}
        aria-busy={pending}
        onEscapeKeyDown={(event) => {
          if (pending) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <DialogHeader className="text-start">
          <DialogTitle>{t('exportTitle')}</DialogTitle>
          <DialogDescription>{t('exportDescription')}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2" role="radiogroup" aria-label={t('exportFormat')}>
          {formats.map(({ key, icon: Icon }) => {
            const selected = format === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={pending}
                className={cn(
                  'group flex min-h-16 items-center gap-3 rounded-lg border px-3 text-start transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
                  selected ? 'border-foreground/25 bg-accent' : 'hover:bg-accent/50',
                )}
                onClick={() => {
                  setFormat(key);
                  setFailure(null);
                }}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-background shadow-xs ring-1 ring-border">
                  <Icon className="size-4 text-muted-foreground" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t(key)}</span>
                  {(key === 'markdown' || key === 'pdf') && (
                    <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                      {t(key === 'markdown' ? 'markdownExportHint' : 'pdfExportHint')}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-full border',
                    selected && 'border-primary bg-primary text-primary-foreground',
                  )}
                  aria-hidden
                >
                  {selected && <Check className="size-3" />}
                </span>
              </button>
            );
          })}
        </div>

        {format === 'pdf' && (
          <DocumentPrintOptionsFields
            value={printOptions}
            disabled={pending}
            onChange={setPrintOptions}
          >
            {hasComments && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="pdf-includeComments"
                  checked={withComments}
                  disabled={pending}
                  onCheckedChange={(checked) => setWithComments(checked === true)}
                />
                <Label htmlFor="pdf-includeComments" className="font-normal">
                  {t('pdfOptions.includeComments')}
                </Label>
              </div>
            )}
          </DocumentPrintOptionsFields>
        )}

        {failure && (
          <p
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {t(failure === 'limit' ? 'exportTooLarge' : 'exportFailed')}
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => changeOpen(false)}
          >
            {t('cancel')}
          </Button>
          <Button type="button" disabled={pending} onClick={() => void download()}>
            {pending ? <Loader2 className="animate-spin" /> : <Download />}
            {pending ? t('exporting') : t(format === 'pdf' ? 'print' : 'download')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
