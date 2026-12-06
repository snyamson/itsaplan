import type { MailDraftSeed } from '../services/mailCompose.service';

const isEmpty = (html: string) => !html.replace(/<p>\s*<\/p>/gi, '').trim();

// A new message or a reply starts with an empty line, then the signature. The quoted
// original is added after the message when it is saved, so the signature is above it.
// A draft that was opened, or a message that already has text, keeps what it has.
export function withSignature(seed: MailDraftSeed, signature: string | null): MailDraftSeed {
  const html = signature?.trim() ?? '';
  if (!html || isEmpty(html) || seed.draftId || seed.text || seed.bodyHtml) return seed;
  return { ...seed, bodyHtml: `<p></p>${html}` };
}

// The signature chosen for this kind of message: replies and forwards have their own.
export function chosenSignature(
  list:
    | { signatures: { id: string; html: string }[]; newId: string | null; replyId: string | null }
    | undefined,
  seed: Pick<MailDraftSeed, 'inReplyTo' | 'forwardOf'>,
): string | null {
  if (!list) return null;
  const id = seed.inReplyTo || seed.forwardOf ? list.replyId : list.newId;
  return list.signatures.find((signature) => signature.id === id)?.html ?? null;
}
