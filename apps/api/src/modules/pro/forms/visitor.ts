import { HttpError } from '#shared/lib';

// The caller's address as the proxy in front reports it. The first entry of
// X-Forwarded-For is the caller's own claim, so the last one is taken.
export function visitorAddress(headers: Headers): string {
  const named = process.env.CLIENT_IP_HEADER;
  const value = headers.get(named || 'x-forwarded-for');
  return value?.split(',').at(-1)?.trim() || 'unknown';
}

const WINDOW_MS = 10 * 60_000;
// Kept in this process; the daily numbers in the database are what hold across replicas.
const windows = new Map<string, { start: number; count: number }>();

export function countVisit(key: string, most: number): void {
  const now = Date.now();
  if (windows.size > 10_000)
    for (const [one, window] of windows) if (now - window.start >= WINDOW_MS) windows.delete(one);
  let window = windows.get(key);
  if (!window || now - window.start >= WINDOW_MS)
    windows.set(key, (window = { start: now, count: 0 }));
  if (++window.count > most) throw new HttpError(429, 'Too many requests. Try again later.');
}

export const resetVisits = () => windows.clear();
