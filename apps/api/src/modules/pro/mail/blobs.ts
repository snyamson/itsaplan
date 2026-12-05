import { HttpError } from '#shared/lib';
import { engineFetch, unavailable } from './engine';
import { requireMailbox } from './mailbox';

const MAX_BYTES = 25 * 1024 * 1024;

const encodeName = (name: string) =>
  encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

// A stranger's file is only ever a download: whatever it claims to be, a browser that is
// sent here saves it and runs nothing.
export async function downloadAttachment(
  userId: string,
  blobId: string,
  name: string,
): Promise<Response> {
  const mailbox = await requireMailbox(userId);
  const path = `/jmap/download/${encodeURIComponent(mailbox.userId)}/${encodeURIComponent(blobId)}/${encodeName(name)}`;
  const response = await engineFetch(mailbox.config, mailbox.userId, path);
  if (response.status === 404) throw new HttpError(404, 'Attachment not found');
  if (!response.ok) throw unavailable();
  if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) {
    throw new HttpError(413, 'The attachment is too large to open here');
  }
  const headers = new Headers({
    'content-type': response.headers.get('content-type') ?? 'application/octet-stream',
    'content-disposition': `attachment; filename*=UTF-8''${encodeName(name)}`,
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; sandbox",
    'cache-control': 'private, no-store',
  });
  const length = response.headers.get('content-length');
  if (length) headers.set('content-length', length);
  return new Response(response.body, { headers });
}
