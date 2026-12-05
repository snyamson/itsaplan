import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailConfirmButton', () => {
  it('acts only on the second press', async () => {
    const { default: MailConfirmButton } = await import('./MailConfirmButton');
    let done = 0;
    page.render(
      <MailConfirmButton confirm={words.confirmRemove} onConfirm={() => (done += 1)}>
        {words.remove}
      </MailConfirmButton>,
    );
    page.click(page.button(words.remove));
    assert.equal(done, 0);
    page.click(page.button(words.confirmRemove));
    assert.equal(done, 1);
  });
});
