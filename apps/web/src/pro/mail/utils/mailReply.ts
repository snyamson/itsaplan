import { escapeHtml, sanitiseMail } from './mailDocument';

export type ReplyKind = 'reply' | 'replyAll' | 'forward';

export interface MailAddress {
  name: string | null;
  email: string;
}

export interface ReplySource {
  id: string;
  threadId: string;
  from: MailAddress | null;
  replyTo: MailAddress[];
  to: MailAddress[];
  cc: MailAddress[];
  subject: string;
  messageId: string | null;
  references: string[];
  html: string | null;
  text: string | null;
}

export interface ReplyDraft {
  to: string;
  cc: string;
  subject: string;
  quoted: string;
  inReplyTo?: string;
  references?: string[];
  threadId?: string;
  forwardOf?: string;
}

const QUOTE = '<blockquote data-quote';
const MAX_QUOTE = 600_000;

export const formatAddress = ({ name, email }: MailAddress) =>
  name ? `"${name.replace(/"/g, '')}" <${email}>` : email;

const sameAs = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// Each address once, leaving out the ones already named.
function unique(list: MailAddress[], taken: string[]): MailAddress[] {
  const seen = new Set(taken.map((email) => email.toLowerCase()));
  return list.filter(({ email }) => {
    if (seen.has(email.toLowerCase())) return false;
    seen.add(email.toLowerCase());
    return true;
  });
}

function recipients(source: ReplySource, kind: ReplyKind, own: string) {
  if (kind === 'forward') return { to: [], cc: [] };
  const ownMessage = !!source.from && sameAs(source.from.email, own);
  const answer = source.replyTo.length ? source.replyTo : source.from ? [source.from] : [];
  const first = ownMessage ? source.to : answer;
  const to = unique(kind === 'replyAll' ? [...first, ...source.to] : first, [own]);
  const cc =
    kind === 'replyAll' ? unique(source.cc, [own, ...to.map((address) => address.email)]) : [];
  return { to, cc };
}

// A draft may take at most 1 MB, so a very large original is quoted as shortened text.
function quote({ html, text }: ReplySource): string {
  if (html && html.length <= MAX_QUOTE) {
    // The sender's styles would apply to what you write above their words.
    return sanitiseMail(html, { showRemote: true, inline: {} }).replace(
      /<style[\s\S]*?<\/style>/gi,
      '',
    );
  }
  const plain = escapeHtml((text ?? '').slice(0, MAX_QUOTE / 6));
  return `<pre style="white-space:pre-wrap">${plain}</pre>`;
}

export function replyDraft(source: ReplySource, kind: ReplyKind, own: string): ReplyDraft {
  const bare = source.subject.replace(/^(\s*(re|fwd|fw):)+\s*/i, '');
  const { to, cc } = recipients(source, kind, own);
  const original = quote(source);
  const draft = {
    to: to.map(formatAddress).join(', '),
    cc: cc.map(formatAddress).join(', '),
    subject: `${kind === 'forward' ? 'Fwd' : 'Re'}: ${bare}`,
    quoted: `${QUOTE}>${original}</blockquote>`,
  };
  if (kind === 'forward') return { ...draft, forwardOf: source.id };
  return {
    ...draft,
    threadId: source.threadId,
    ...(source.messageId
      ? { inReplyTo: source.messageId, references: [...source.references, source.messageId] }
      : {}),
  };
}

export function composeHtml(typed: string, quoted: string): string {
  return `<div>${escapeHtml(typed).replace(/\n/g, '<br>')}</div>${quoted}`;
}

// The quoted part of a saved draft; what was typed is kept as the draft's text.
export function splitDraft(html: string): { quoted: string } {
  const at = html.indexOf(QUOTE);
  return { quoted: at < 0 ? '' : html.slice(at) };
}
