import type { MailFolder } from '../services/mail.service';

export function mailNav(
  role: string | null | undefined,
  configured: boolean | undefined,
  folders: MailFolder[] | undefined,
): { unread: number } | null {
  if (role !== 'god' || !configured) return null;
  return { unread: folders?.find((folder) => folder.role === 'inbox')?.unread ?? 0 };
}
