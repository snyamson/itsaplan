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
  to: [{ name: null, email: 'me@mail.test' }],
  cc: [{ name: 'Kofi', email: 'kofi@mail.test' }],
  bcc: [],
  replyTo: [],
  subject: 'Visit',
  preview: 'See you on Thursday',
  receivedAt: '2026-12-05T10:00:00Z',
  unread: false,
  starred: false,
  hasAttachment: false,
  messageId: null,
  references: [],
  folder: null,
  draft: false,
  html: null,
  text: 'See you on Thursday.\nBring the plan.',
  attachments: [],
  ...extra,
});

async function render(props: { initiallyOpen: boolean; message?: object; edited?: string[] }) {
  const { default: MailThreadMessage } = await import('./MailThreadMessage');
  page.render(
    <QueryClientProvider client={new QueryClient()}>
      <MailThreadMessage
        message={message(props.message) as never}
        initiallyOpen={props.initiallyOpen}
        onEditDraft={(id) => props.edited?.push(id)}
      />
    </QueryClientProvider>,
  );
}

describe('a message in a conversation', () => {
  it('folds to one line with who wrote it and the start of what they said', async () => {
    await render({ initiallyOpen: false });
    const text = page.text();
    assert.ok(text.includes('Ama Boateng'));
    assert.ok(text.includes('See you on Thursday'));
    assert.ok(!text.includes('Bring the plan'));
    assert.ok(!text.includes('kofi@mail.test'));
  });

  it('opens to say who wrote it, to whom and when, and shows plain text on the page itself', async () => {
    await render({ initiallyOpen: false });
    page.click(document.querySelector<HTMLElement>('button[aria-expanded]')!);
    const text = page.text();
    assert.ok(text.includes('ama@mail.test'));
    assert.ok(text.includes(`${words.to}: me@mail.test`));
    assert.ok(text.includes('kofi@mail.test'));
    assert.ok(text.includes('Bring the plan.'));
    assert.equal(document.querySelector('iframe'), null);
  });

  it('puts formatted mail in a sealed frame, and has no reply buttons of its own', async () => {
    await render({ initiallyOpen: true, message: { html: '<p>Formatted</p>' } });
    assert.ok(document.querySelector('iframe'));
    for (const label of [words.reply, words.replyAll, words.forward]) {
      assert.ok(
        !Array.from(document.querySelectorAll('button')).some((b) => b.textContent === label),
      );
    }
  });

  it('marks a draft, and offers to edit it', async () => {
    const edited: string[] = [];
    await render({ initiallyOpen: true, message: { draft: true }, edited });
    assert.ok(page.text().includes(words.draft));
    page.click(page.button(words.edit));
    assert.deepEqual(edited, ['m1']);
  });
});
