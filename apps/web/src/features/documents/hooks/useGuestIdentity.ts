import { useCallback, useEffect, useState } from 'react';

const KEY = 'guest-key';
const NAME = 'guest-name';

export const GUEST_NAME_MAX = 60;

function read(storage: string): string | null {
  try {
    return window.localStorage.getItem(storage);
  } catch {
    return null;
  }
}

function write(storage: string, value: string) {
  try {
    window.localStorage.setItem(storage, value);
  } catch {
    // Storage is blocked: the value lasts until the page closes.
  }
}

function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// What this browser keeps about a guest: a random key that tells their comments from
// others', and the name they gave. Both are read in an effect, since a stored value in the
// markup would not match the server's. `key` stays null until then.
export function useGuestIdentity() {
  const [key, setKey] = useState<string | null>(null);
  const [name, setNameState] = useState<string | null>(null);
  useEffect(() => {
    let stored = read(KEY);
    if (!stored || !/^[A-Za-z0-9_-]{32,100}$/.test(stored)) {
      stored = newKey();
      write(KEY, stored);
    }
    setKey(stored);
    setNameState(read(NAME));
  }, []);
  const setName = useCallback((value: string) => {
    const clean = value.replace(/\s+/g, ' ').trim().slice(0, GUEST_NAME_MAX);
    write(NAME, clean);
    setNameState(clean);
  }, []);
  return { key, name, setName };
}
