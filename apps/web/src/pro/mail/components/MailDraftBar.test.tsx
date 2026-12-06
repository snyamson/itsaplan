import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailDraftBar', () => {
  it('offers to carry on with a draft or throw it away, with a second press', async () => {
    const { default: MailDraftBar } = await import('./MailDraftBar');
    const log: string[] = [];
    page.render(
      <MailDraftBar
        drafts={[{ id: 'd1' }, { id: 'd2' }] as never}
        onEdit={(id) => log.push(`edit:${id}`)}
        onDiscard={(id) => log.push(`discard:${id}`)}
      />,
    );
    assert.equal(document.querySelectorAll('li').length, 2);
    assert.ok(page.text().includes(words.draftWaiting));
    page.click(document.querySelectorAll<HTMLElement>('li button')[0]!);
    assert.deepEqual(log, ['edit:d1']);
    page.click(page.button(words.discard));
    assert.equal(log.length, 1);
    page.click(page.button(words.confirmRemove));
    assert.deepEqual(log, ['edit:d1', 'discard:d1']);
  });

  it('shows nothing when there is no draft', async () => {
    const { default: MailDraftBar } = await import('./MailDraftBar');
    page.render(<MailDraftBar drafts={[]} onEdit={() => {}} onDiscard={() => {}} />);
    assert.equal(page.text(), '');
  });
});
