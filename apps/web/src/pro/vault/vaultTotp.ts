/* RFC 6238 TOTP (and RFC 4226 HOTP underneath) on WebCrypto HMAC. */

export type TotpAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-512';

export interface TotpConfig {
  secret: string;
  algorithm: TotpAlgorithm;
  digits: number;
  period: number;
  issuer?: string;
  account?: string;
}

const RFC4648 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(input: string): Uint8Array<ArrayBuffer> {
  const clean = input.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    const idx = RFC4648.indexOf(ch);
    if (idx < 0) {
      throw new Error(`"${ch}" is not a valid character in a TOTP secret.`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

const ALGS: Record<string, TotpAlgorithm> = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' };

/** Accepts an otpauth:// URI or a bare base32 secret. */
export function parseTotp(input: string): TotpConfig {
  const trimmed = input.trim();
  if (!trimmed.toLowerCase().startsWith('otpauth://')) {
    base32Decode(trimmed);
    return {
      secret: trimmed.replace(/\s/g, '').toUpperCase(),
      algorithm: 'SHA-1',
      digits: 6,
      period: 30,
    };
  }
  const url = new URL(trimmed);
  if (url.host.toLowerCase() !== 'totp') {
    throw new Error('Only time-based (TOTP) codes are supported.');
  }
  const secret = url.searchParams.get('secret');
  if (!secret) {
    throw new Error('The otpauth link has no secret.');
  }
  base32Decode(secret);
  const label = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  const [labelIssuer, account] = label.includes(':') ? label.split(/:(.*)/s) : [undefined, label];
  const algorithm = ALGS[(url.searchParams.get('algorithm') ?? 'SHA1').toUpperCase()] ?? 'SHA-1';
  const digits = Number(url.searchParams.get('digits') ?? 6);
  const period = Number(url.searchParams.get('period') ?? 30);
  return {
    secret: secret.toUpperCase(),
    algorithm,
    digits: digits === 8 ? 8 : 6,
    period: period > 0 ? period : 30,
    issuer: url.searchParams.get('issuer') ?? labelIssuer,
    account: account || undefined,
  };
}

export async function hotp(
  key: Uint8Array<ArrayBuffer>,
  counter: number,
  digits: number,
  algorithm: TotpAlgorithm,
): Promise<string> {
  const msg = new Uint8Array(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: algorithm }, false, [
    'sign',
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  const offset = mac[mac.length - 1] & 0x0f;
  const bin =
    ((mac[offset] & 0x7f) << 24) |
    (mac[offset + 1] << 16) |
    (mac[offset + 2] << 8) |
    mac[offset + 3];
  return (bin % 10 ** digits).toString().padStart(digits, '0');
}

export async function totp(
  config: TotpConfig,
  now = Date.now(),
): Promise<{ code: string; remaining: number }> {
  const step = Math.floor(now / 1000 / config.period);
  const code = await hotp(base32Decode(config.secret), step, config.digits, config.algorithm);
  const remaining = config.period - (Math.floor(now / 1000) % config.period);
  return { code, remaining };
}

/** "482913" → "482 913" */
export const formatCode = (code: string): string =>
  code.length === 8
    ? `${code.slice(0, 4)} ${code.slice(4)}`
    : `${code.slice(0, 3)} ${code.slice(3)}`;
