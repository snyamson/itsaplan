import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailThreadGroup', () => {
  it('stands for the folded messages by their number, and opens them when pressed', async () => {
    const { default: MailThreadGroup } = await import('./MailThreadGroup');
    let opened = 0;
    page.render(<MailThreadGroup count={5} onOpen={() => (opened += 1)} />);
    const button = page.button(words.showHidden);
    assert.equal(button.textContent, '5');
    page.click(button);
    assert.equal(opened, 1);
  });
});
