/* Password and passphrase generation. Uniform choice by rejection sampling —
   `random % n` is biased whenever n does not divide 2^32. */
import { WORDS } from './vaultWordlist';

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** leave out 0/O, 1/l/I — for passwords you may have to type from a phone */
  unambiguous: boolean;
}

export const DEFAULT_PASSWORD: PasswordOptions = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
  unambiguous: false,
};

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalise: boolean;
  number: boolean;
}

/* 6 words × log2(1296) ≈ 62 bits before the digit — comfortably out of reach
   of offline guessing against Argon2id. */
export const DEFAULT_PASSPHRASE: PassphraseOptions = {
  words: 6,
  separator: '-',
  capitalise: true,
  number: true,
};

export function randomInt(n: number): number {
  if (n <= 0 || n > 2 ** 32) {
    throw new RangeError('n out of range');
  }
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % n;
    }
  }
}

const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?/~',
};
const AMBIGUOUS = /[0O1lI|]/g;

export function generatePassword(opts: PasswordOptions = DEFAULT_PASSWORD): string {
  const pools = (Object.keys(SETS) as (keyof typeof SETS)[])
    .filter((k) => opts[k])
    .map((k) => (opts.unambiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]));
  if (pools.length === 0) {
    throw new Error('Choose at least one kind of character.');
  }
  const length = Math.max(opts.length, pools.length);
  const all = pools.join('');
  // One character from each chosen pool, the rest from all of them, then shuffle.
  const chars = pools.map((p) => p[randomInt(p.length)]);
  while (chars.length < length) {
    chars.push(all[randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function generatePassphrase(opts: PassphraseOptions = DEFAULT_PASSPHRASE): string {
  const words = Array.from({ length: Math.max(3, opts.words) }, () => {
    const w = WORDS[randomInt(WORDS.length)];
    return opts.capitalise ? w[0].toUpperCase() + w.slice(1) : w;
  });
  if (opts.number) {
    const i = randomInt(words.length);
    words[i] += String(randomInt(10));
  }
  return words.join(opts.separator);
}

/** Bits of entropy for a generated secret, for the strength label under the generator. */
export function passwordBits(opts: PasswordOptions): number {
  const size = (Object.keys(SETS) as (keyof typeof SETS)[])
    .filter((k) => opts[k])
    .reduce((n, k) => n + (opts.unambiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]).length, 0);
  return size ? Math.floor(opts.length * Math.log2(size)) : 0;
}

export function passphraseBits(opts: PassphraseOptions): number {
  return Math.floor(
    opts.words * Math.log2(WORDS.length) + (opts.number ? Math.log2(10 * opts.words) : 0),
  );
}
