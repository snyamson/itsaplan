import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const message = (extra: object = {}) => ({
  id: 'm1',
  threadId: 't1',
  from: { name: 'Ama Boateng', email: 'ama@mail.test' },
  to: [
    { name: null, email: 'me@mail.test' },
    { name: 'Esi', email: 'esi@mail.test' },
  ],
  cc: [{ name: 'Kofi', email: 'kofi@mail.test' }],
  bcc: [],
  replyTo: [],
  subject: 'Visit',
  preview: 'See you on Thursday',
  receivedAt: new Date(Date.now() - 4 * 86_400_000).toISOString(),
  unread: false,
  starred: false,
  hasAttachment: false,
  messageId: null,
  references: [],
  folder: null,
  draft: false,
  html: null,
  text: 'See you on Thursday.\nBring the plan.\n\nOn Tue, Dec 1, 2026 at 10:00 AM Esi <esi@mail.test> wrote:\n> Are we meeting?',
  attachments: [],
  ...extra,
});

async function render(props: { initiallyOpen: boolean; message?: object }) {
  const { default: MailThreadMessage } = await import('./MailThreadMessage');
  const log: string[] = [];
  page.render(
    <QueryClientProvider client={new QueryClient()}>
      <MailThreadMessage
        message={message(props.message) as never}
        initiallyOpen={props.initiallyOpen}
        onReply={(m, kind) => log.push(`${kind}:${m.id}`)}
        onStar={(m) => log.push(`star:${m.id}`)}
      />
    </QueryClientProvider>,
  );
  return log;
}
const item = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (entry) => entry.textContent === label,
  )!;

describe('a message in a conversation', () => {
  it('folds to one line with who wrote it, the start of what they said and when', async () => {
    await render({ initiallyOpen: false });
    const text = page.text();
    assert.ok(text.includes('Ama Boateng'));
    assert.ok(text.includes('See you on Thursday'));
    assert.ok(!text.includes('Bring the plan'));
    assert.ok(!text.includes('kofi@mail.test'));
  });

  it('opens to name who wrote it and say when, in dates and in days', async () => {
    await render({ initiallyOpen: false });
    page.click(document.querySelector<HTMLElement>('[role="button"][aria-expanded]')!);
    const text = page.text();
    assert.ok(text.includes('ama@mail.test'));
    assert.ok(/\(4 days ago\)/.test(text), text.slice(0, 300));
    assert.ok(text.includes('Bring the plan.'));
  });

  it('says who it went to by name, and spells everyone out on request', async () => {
    await render({ initiallyOpen: true });
    assert.ok(page.text().includes(`${words.to} me@mail.test, Esi`));
    assert.ok(!page.text().includes('esi@mail.test'));
    page.click(page.button(words.details));
    const text = page.text();
    assert.ok(text.includes('Esi <esi@mail.test>'));
    assert.ok(text.includes('Kofi <kofi@mail.test>'));
  });

  it('keeps the text a reply quotes out of the way until asked, as text on the page', async () => {
    await render({ initiallyOpen: true });
    assert.ok(!page.text().includes('Are we meeting?'));
    page.click(page.button(words.showQuoted));
    assert.ok(page.text().includes('Are we meeting?'));
    assert.equal(document.querySelector('iframe'), null);
  });

  it('puts formatted mail in a sealed frame, and its quoted part in a second one', async () => {
    await render({
      initiallyOpen: true,
      message: { html: '<p>Formatted</p><blockquote type="cite">older words</blockquote>' },
    });
    assert.equal(document.querySelectorAll('iframe').length, 1);
    page.click(page.button(words.showQuoted));
    assert.equal(document.querySelectorAll('iframe').length, 2);
  });

  it('stars, replies and offers the rest from the message itself', async () => {
    const log = await render({ initiallyOpen: true });
    page.click(page.button(words.star));
    page.click(page.button(words.reply));
    page.click(page.button(words.moreActions));
    page.click(item(words.replyAll));
    page.click(page.button(words.moreActions));
    page.click(item(words.forward));
    assert.deepEqual(log, ['star:m1', 'reply:m1', 'replyAll:m1', 'forward:m1']);
  });
});
