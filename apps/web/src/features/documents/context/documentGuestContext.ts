import { createContext, useContext } from 'react';

// Set where a page is opened through its public link by someone with no account. The hooks
// that read and write the page and its comments then call the link's routes instead of the
// project's. `key` is what this browser sends to tell its own comments from others'.
// `askName` gives the name the guest goes by, asking for it first if they have not given one,
// and rejects when they decline.
export interface DocumentGuest {
  token: string;
  key: string;
  name: string | null;
  askName: () => Promise<string>;
  changeName: () => void;
  // Counts the times the page changed under the guest, so what is not a query can read it.
  pulse: number;
}

export const DocumentGuestContext = createContext<DocumentGuest | null>(null);

export const useDocumentGuest = () => useContext(DocumentGuestContext);
