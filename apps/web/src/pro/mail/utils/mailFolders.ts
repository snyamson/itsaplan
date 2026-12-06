import type { MailFolder } from '../services/mail.service';

const ROLES = ['inbox', 'drafts', 'sent', 'archive', 'junk', 'trash'] as const;
const ROLE_KEYS = { archive: 'archiveFolder' } as const;

export type FolderKey = 'inbox' | 'drafts' | 'sent' | 'archiveFolder' | 'junk' | 'trash';

// The standard folders are named in your language; your own keep the name you gave them.
export function folderKey(role: string | null): FolderKey | null {
  if (!role || !(ROLES as readonly string[]).includes(role)) return null;
  return (ROLE_KEYS[role as keyof typeof ROLE_KEYS] ?? role) as FolderKey;
}

const rank = ({ role }: MailFolder) => {
  const at = (ROLES as readonly (string | null)[]).indexOf(role);
  return at < 0 ? ROLES.length : at;
};

export const sortFolders = (folders: MailFolder[]) =>
  [...folders].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));

// Unread mail, except in Drafts, where what counts is what is still to be finished.
export const folderCount = (folder: MailFolder): number =>
  folder.role === 'drafts' ? folder.total : folder.unread;
