import { getInstanceEmailConfig } from '@repo/db';
import { trustedOrigins } from '@repo/auth';
import {
  escapeHtml,
  hasEmailProvider,
  localeDirection,
  sendEmail,
  type Locale,
} from '@repo/mailer';
import { REPLY_WORDS } from './words';

export const requestLink = (token: string) => `${trustedOrigins[0]}/p/requests/${token}`;

// Sent only when a member answers: the sender's address is unchecked, so nothing a stranger
// does by themselves sends mail to it.
export async function sendReplyEmail(input: {
  to: string;
  locale: string;
  name: string;
  subject: string;
  body: string;
  token: string;
}): Promise<boolean> {
  const config = await getInstanceEmailConfig();
  if (!config || !hasEmailProvider(config)) return false;
  const locale = input.locale as Locale;
  const words = REPLY_WORDS[locale] ?? REPLY_WORDS.en;
  const url = requestLink(input.token);
  const replied = words.replied.replace('{name}', () => input.name);

  const result = await sendEmail(config, {
    to: input.to,
    subject: words.subject.replace('{subject}', () => input.subject.replace(/\s+/g, ' ')),
    text: [replied, input.body, `${words.view}: ${url}`].join('\n\n'),
    html:
      `<div dir="${localeDirection(locale)}"><p>${escapeHtml(replied)}</p>` +
      `<p style="white-space:pre-wrap">${escapeHtml(input.body)}</p>` +
      `<p><a href="${escapeHtml(url)}">${escapeHtml(words.view)}</a></p></div>`,
  });
  if (!result.ok) console.error('[forms] reply email failed:', result.error);
  return result.ok;
}
