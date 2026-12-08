import { db, getInstanceEmailConfig, project, team, workspace } from '@repo/db';
import { savedLocaleOf, trustedOrigins } from '@repo/auth';
import {
  DEFAULT_LOCALE,
  escapeHtml,
  hasEmailProvider,
  localeDirection,
  sendEmail,
} from '@repo/mailer';
import { eq } from 'drizzle-orm';
import type { BudgetWarning } from './enforce';
import { BUDGET_WORDS } from './words';

async function nameOf(warning: BudgetWarning, eachPerson: string): Promise<string> {
  if (warning.scope === 'person') return eachPerson;
  const table = warning.teamId ? team : warning.projectId ? project : workspace;
  const id = warning.teamId ?? warning.projectId ?? warning.workspaceId;
  const [row] = await db.select({ name: table.name }).from(table).where(eq(table.id, id));
  return row?.name ?? '';
}

// Sent at once, as a team invite is: the notification outbox belongs to a project.
export async function sendBudgetWarning(warning: BudgetWarning): Promise<boolean> {
  const config = await getInstanceEmailConfig();
  if (!config || !hasEmailProvider(config)) return false;

  const locale = (await savedLocaleOf(warning.to)) ?? DEFAULT_LOCALE;
  const words = BUDGET_WORDS[locale];
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  const values: Record<string, string> = {
    name: await nameOf(warning, words.eachPerson),
    percent: String(Math.floor((warning.spent / warning.limit) * 100)),
    spent: money.format(warning.spent),
    limit: money.format(warning.limit),
    period: words.periods[warning.period],
  };
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
  const lines = [fill(words.spent), words.stops];
  const url = `${trustedOrigins[0]}/workspaces/${warning.workspaceId}/agent-budgets`;

  const result = await sendEmail(config, {
    to: warning.to,
    subject: fill(words.subject),
    text: [...lines, url].join('\n\n'),
    html: `<div dir="${localeDirection(locale)}">${lines
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join('')}<p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p></div>`,
  });
  if (!result.ok) console.error('[budgets] warning email failed:', result.error);
  return result.ok;
}
