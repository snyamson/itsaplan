const MIN_SECRET_LENGTH = 32;
const DEFAULT_TIMEOUT_MS = 15_000;

export interface MailConfig {
  url: string;
  secret: string;
  timeoutMs: number;
}

// Mail is off until the engine's address and the shared secret are both set.
export function mailConfig(): MailConfig | null {
  const url = process.env.MAIL_ENGINE_URL?.replace(/\/+$/, '');
  const secret = process.env.MAIL_BRIDGE_SECRET;
  if (!url || !secret || secret.length < MIN_SECRET_LENGTH) return null;
  const asked = Number(process.env.MAIL_ENGINE_TIMEOUT_MS);
  const timeoutMs = Number.isInteger(asked) && asked > 0 ? asked : DEFAULT_TIMEOUT_MS;
  return { url, secret, timeoutMs };
}
