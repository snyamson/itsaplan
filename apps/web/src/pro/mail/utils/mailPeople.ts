import type { MailAddress } from './mailReply';

// A person as the reader knows them: the name they sign with, else their address.
export const personName = (address: MailAddress | null): string =>
  address?.name?.trim() || address?.email || '';

// The same with the address spelled out, for a line that says who it went to.
export const personLine = (address: MailAddress): string =>
  address.name?.trim() ? `${address.name.trim()} <${address.email}>` : address.email;

export const personInitial = (address: MailAddress | null): string =>
  personName(address).charAt(0).toUpperCase() || '?';
