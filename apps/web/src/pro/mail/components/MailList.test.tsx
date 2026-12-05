import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const item = (id: string, extra: object = {}) => ({
  id,
  threadId: `t${id}`,
  from: { name: 'Ama', email: 'ama@mail.test' },
  to: [],
  subject: `Subject ${id}`,
  preview: 'Preview',
  receivedAt: '2026-12-05T10:00:00Z',
  unread: false,
  starred: false,
  hasAttachment: false,
  ...extra,
});

async function render(props: object) {
  const { default: MailList } = await import('./MailList');
  const opened: string[] = [];
  page.render(
    <MailList
      items={[]}
      loading={false}
      searching={false}
      selected={null}
      hasMore={false}
      onMore={() => {}}
      onOpen={(message) => opened.push(message.id)}
      {...props}
    />,
  );
  return opened;
}

describe('MailList', () => {
  it('marks unread messages and opens the one you press', async () => {
    const opened = await render({ items: [item('1', { unread: true }), item('2')] });
    const rows = document.querySelectorAll('li button');
    assert.equal(rows.length, 2);
    assert.ok(rows[0]!.textContent!.includes(words.unread));
    assert.ok(!rows[1]!.textContent!.includes(words.unread));
    page.click(rows[1] as HTMLElement);
    assert.deepEqual(opened, ['2']);
  });

  it('says when a folder is empty or a search found nothing', async () => {
    await render({});
    assert.ok(page.text().includes(words.empty));
    await render({ searching: true });
    assert.ok(page.text().includes(words.noResults));
  });

  it('shows a placeholder while loading, and offers more when there is more', async () => {
    await render({ loading: true });
    assert.ok(!page.text().includes(words.empty));
    await render({ items: [item('1')], hasMore: true });
    page.button(words.loadMore);
  });

  it('names a message without a subject', async () => {
    await render({ items: [item('1', { subject: '' })] });
    assert.ok(page.text().includes(words.noSubject));
  });
});
