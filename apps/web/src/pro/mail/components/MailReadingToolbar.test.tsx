import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const folder = (id: string, role: string | null, name = id) => ({
  id,
  name,
  role,
  unread: 0,
  total: 0,
});
const FOLDERS = [
  folder('inbox', 'inbox'),
  folder('drafts', 'drafts'),
  folder('sent', 'sent'),
  folder('archive', 'archive'),
  folder('trash', 'trash'),
  folder('mine', null, 'Projects'),
];
const item = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (entry) => entry.textContent === label,
  )!;

async function render(current: string, extra: object = {}) {
  const { default: MailReadingToolbar } = await import('./MailReadingToolbar');
  const log: string[] = [];
  page.render(
    <MailReadingToolbar
      folders={FOLDERS}
      folder={FOLDERS.find((entry) => entry.id === current)}
      starred={false}
      canReply
      disabled={false}
      onBack={() => log.push('back')}
      onAction={(action, to) => log.push(to ? `${action}:${to}` : action)}
      onSnooze={(until) => log.push(`snooze:${new Date(until).getHours()}`)}
      onReply={(kind) => log.push(kind)}
      {...extra}
    />,
  );
  return log;
}

describe('MailReadingToolbar', () => {
  it('has a button for each thing you can do with a conversation, each named', async () => {
    const log = await render('inbox');
    for (const [label, expected] of [
      [words.archive, 'archive'],
      [words.markJunk, 'junk'],
      [words.delete, 'trash'],
      [words.reply, 'reply'],
      [words.replyAll, 'replyAll'],
      [words.forward, 'forward'],
      [words.star, 'star'],
      [words.markUnread, 'unread'],
      [words.back, 'back'],
    ] as const) {
      page.click(page.button(label));
      assert.equal(log.at(-1), expected, label);
    }
  });

  it('moves a conversation to a folder of your choice, but not where it already is or to Sent', async () => {
    const log = await render('inbox');
    page.click(page.button(words.move));
    const names = Array.from(document.querySelectorAll('[role="menuitem"]')).map(
      (entry) => entry.textContent,
    );
    assert.deepEqual(names, [words.archiveFolder, words.trash, 'Projects']);
    page.click(item('Projects'));
    assert.equal(log.at(-1), 'move:mine');
  });

  it('snoozes only from the inbox', async () => {
    const log = await render('inbox');
    page.click(page.button(words.snooze));
    page.click(item(words.snoozeTomorrow));
    assert.equal(log.at(-1), 'snooze:8');
  });

  it('offers no snooze in another folder, and deleting for good from Trash needs a second press', async () => {
    const log = await render('trash');
    assert.ok(
      !Array.from(document.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === words.snooze,
      ),
    );
    page.click(page.button(words.deleteForever));
    assert.ok(!log.includes('delete'));
    page.click(page.button(words.confirmDelete));
    assert.equal(log.at(-1), 'delete');
  });

  it('has no reply buttons when there is nothing to reply to', async () => {
    await render('inbox', { canReply: false });
    assert.ok(
      !Array.from(document.querySelectorAll('button')).some(
        (b) => b.getAttribute('aria-label') === words.reply,
      ),
    );
  });
});
