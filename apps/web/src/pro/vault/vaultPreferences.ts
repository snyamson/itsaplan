'use client';

// How soon the vault locks and the clipboard clears. Not secret, so kept in this browser.
export type VaultPreferences = {
  idleMinutes: number;
  hiddenMinutes: number;
  clipboardSeconds: number;
};

export const DEFAULT_PREFERENCES: VaultPreferences = {
  idleMinutes: 2,
  hiddenMinutes: 1,
  clipboardSeconds: 30,
};

const KEY = 'vault-preferences';
const within = (value: unknown, min: number, max: number, fallback: number) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

export function cleanPreferences(value: Partial<VaultPreferences>): VaultPreferences {
  const defaults = DEFAULT_PREFERENCES;
  return {
    idleMinutes: within(value.idleMinutes, 1, 60, defaults.idleMinutes),
    hiddenMinutes: within(value.hiddenMinutes, 0, 60, defaults.hiddenMinutes),
    clipboardSeconds: within(value.clipboardSeconds, 10, 300, defaults.clipboardSeconds),
  };
}

export function readPreferences(): VaultPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    return cleanPreferences(JSON.parse(window.localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export const writePreferences = (preferences: VaultPreferences) =>
  window.localStorage.setItem(KEY, JSON.stringify(preferences));
