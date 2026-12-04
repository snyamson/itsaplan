'use client';

import { useEffect } from 'react';
import type { VaultPreferences } from './vaultPreferences';
import type { VaultStore } from './vaultStore';

// Locks after a quiet spell, and after the tab has been in the background. Times are
// compared as well as timed, since a sleeping tab's timers run late.
export function useVaultAutoLock(store: VaultStore, preferences: VaultPreferences) {
  useEffect(() => {
    let active = Date.now();
    let hiddenAt: number | null = null;
    const check = () => {
      const now = Date.now();
      const idle = now - active >= preferences.idleMinutes * 60_000;
      const away = hiddenAt !== null && now - hiddenAt >= preferences.hiddenMinutes * 60_000;
      if (idle || away) store.lock();
    };
    const touch = () => {
      check();
      active = Date.now();
    };
    const visibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else {
        check();
        hiddenAt = null;
        return;
      }
      check();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    document.addEventListener('visibilitychange', visibility);
    const timer = window.setInterval(check, 5_000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, touch));
      document.removeEventListener('visibilitychange', visibility);
      window.clearInterval(timer);
    };
  }, [store, preferences]);
}
