import { useEffect, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { fetchMailFile, type MailFile } from '../services/mail.service';

const PICTURE = /^image\/(png|jpe?g|gif|webp)$/i;

export default function MailAttachment({ file }: { file: MailFile }) {
  const t = useTranslations('pro.mail');
  const format = useFormatter();
  const [picture, setPicture] = useState<string | null>(null);
  const isPicture = PICTURE.test(file.type);
  const isPdf = file.type === 'application/pdf';

  useEffect(() => () => void (picture && URL.revokeObjectURL(picture)), [picture]);

  const download = (url: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
  };

  // The type is set here, never taken from the answer, so a view can only be a picture
  // or a PDF.
  const open = async (view: boolean) => {
    // A tab opened after the download would be blocked as a pop-up.
    const tab = view && isPdf ? window.open('', '_blank') : null;
    if (tab) tab.opener = null;
    try {
      const blob = await fetchMailFile(file);
      if (view && isPicture) {
        setPicture(URL.createObjectURL(new Blob([blob], { type: file.type })));
        return;
      }
      const type = tab ? 'application/pdf' : 'application/octet-stream';
      const url = URL.createObjectURL(new Blob([blob], { type }));
      if (tab) tab.location.href = url;
      else download(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      tab?.close();
      toast.error(t('attachmentFailed'));
    }
  };

  return (
    <li className="rounded-md border p-2 text-sm">
      <div className="flex items-center gap-2">
        <span dir="auto" className="max-w-56 truncate">
          {file.name}
        </span>
        <span className="text-xs text-muted-foreground">
          {format.number(Math.max(1, Math.round(file.size / 1024)), {
            style: 'unit',
            unit: 'kilobyte',
          })}
        </span>
        {(isPicture || isPdf) && (
          <Button size="sm" variant="ghost" onClick={() => void open(true)}>
            {t('preview')}
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => void open(false)}>
          {t('download')}
        </Button>
        {picture && (
          <Button size="sm" variant="ghost" onClick={() => setPicture(null)}>
            {t('close')}
          </Button>
        )}
      </div>
      {/* A picture held in memory: there is nothing for next/image to optimise. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture && <img src={picture} alt={file.name} className="mt-2 max-h-96 max-w-full" />}
    </li>
  );
}
