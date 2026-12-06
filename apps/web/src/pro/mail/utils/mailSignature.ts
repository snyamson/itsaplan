import type { MailDraftSeed } from '../services/mailCompose.service';

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

// A signature saved in the old app may be HTML. It is edited and sent as text here.
export function signatureText(signature: string | null | undefined): string {
  const value = signature?.trim() ?? '';
  if (!/<\/?[a-z][a-z0-9]*[\s>/]/i.test(value)) return value;
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]!)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// New text goes above the signature. A draft that was opened already has its own.
export function withSignature(seed: MailDraftSeed, signature: string | null): MailDraftSeed {
  const text = signatureText(signature);
  if (!text || seed.draftId || seed.text) return seed;
  return { ...seed, text: `\n\n${text}` };
}
