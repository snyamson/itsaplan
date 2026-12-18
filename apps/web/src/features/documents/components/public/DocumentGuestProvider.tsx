'use client';

import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { revScope } from '@/utils/revScopes';
import { DocumentGuestContext } from '../../context/documentGuestContext';
import { useGuestIdentity } from '../../hooks/useGuestIdentity';
import DocumentGuestNameDialog from './DocumentGuestNameDialog';

type Waiting = { resolve: (name: string) => void; reject: (error: Error) => void };

// Makes the page below act as a guest of the link `token`, and asks the guest for a name
// when a comment needs one. It also watches the page's change marker: when the marker moves,
// the comments are read again, and `pulse` counts the change for the editing session.
export default function DocumentGuestProvider({
  token,
  documentId,
  children,
}: {
  token: string;
  documentId: number;
  children: ReactNode;
}) {
  const t = useTranslations('documents.guest');
  const { key, name, setName } = useGuestIdentity();
  const [pulse, setPulse] = useState(0);
  useLiveRefresh({
    scope: revScope.guestDocument(documentId),
    targets: [['share', 'document', token, 'comments']],
    onChange: () => setPulse((count) => count + 1),
  });
  const [asking, setAsking] = useState(false);
  const waiting = useRef<Waiting[]>([]);
  const nameRef = useRef(name);
  nameRef.current = name;

  const askName = useCallback(
    () =>
      nameRef.current
        ? Promise.resolve(nameRef.current)
        : new Promise<string>((resolve, reject) => {
            waiting.current.push({ resolve, reject });
            setAsking(true);
          }),
    [],
  );
  const changeName = useCallback(() => setAsking(true), []);
  const settle = (given: string | null) => {
    const queue = waiting.current;
    waiting.current = [];
    setAsking(false);
    for (const item of queue) {
      if (given) item.resolve(given);
      else item.reject(new Error(t('nameNeeded')));
    }
  };

  const value = useMemo(
    () => (key ? { token, key, name, askName, changeName, pulse } : null),
    [token, key, name, askName, changeName, pulse],
  );
  if (!value) return null;

  return (
    <DocumentGuestContext.Provider value={value}>
      {children}
      {asking && (
        <DocumentGuestNameDialog
          initial={name ?? ''}
          onSave={(given) => {
            setName(given);
            settle(given);
          }}
          onCancel={() => settle(null)}
        />
      )}
    </DocumentGuestContext.Provider>
  );
}
