'use client';

import { useQuery } from '@tanstack/react-query';
import { fetchMailFile, type MailMessage } from '../services/mail.service';

const PICTURE = /^image\/(png|jpe?g|gif|webp)$/i;

const dataUrl = (blob: Blob, type: string) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([blob], { type }));
  });

// The pictures a message carries for its own body, by content id.
export function useMailInline(message: MailMessage): Record<string, string> {
  const wanted = message.attachments.filter(
    (file) =>
      file.inlineCid && PICTURE.test(file.type) && message.html?.includes(`cid:${file.inlineCid}`),
  );
  const { data } = useQuery({
    queryKey: ['mail', 'inline', message.id],
    queryFn: async () =>
      Object.fromEntries(
        await Promise.all(
          wanted.map(async (file) => [
            file.inlineCid!,
            await dataUrl(await fetchMailFile(file), file.type),
          ]),
        ),
      ),
    enabled: wanted.length > 0,
    staleTime: Infinity,
  });
  return data ?? {};
}
