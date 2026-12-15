'use client';

import { type ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { DocumentGuestContext } from '../../context/documentGuestContext';
import { useGuestIdentity } from '../../hooks/useGuestIdentity';
import DocumentGuestNameDialog from './DocumentGuestNameDialog';

type Waiting = { resolve: (name: string) => void; reject: (error: Error) => void };

// Makes the page below act as a guest of the link `token`, and asks the guest for a name
// when a comment needs one.
export default function DocumentGuestProvider({
  token,
  children,
}: {
  token: string;
  children: ReactNode;
}) {
  const t = useTranslations('documents.guest');
  const { key, name, setName } = useGuestIdentity();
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
    () => (key ? { token, key, name, askName, changeName } : null),
    [token, key, name, askName, changeName],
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
