import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailFrame', () => {
  it('shows a message in a frame that can neither script nor reach the app', async () => {
    const { default: MailFrame } = await import('./MailFrame');
    page.render(<MailFrame title="Message" document="<p>x</p>" />);
    const frame = document.querySelector('iframe')!;
    assert.equal(frame.getAttribute('sandbox'), 'allow-popups allow-popups-to-escape-sandbox');
    assert.equal(frame.getAttribute('srcdoc'), '<p>x</p>');
    assert.equal(frame.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal(frame.getAttribute('src'), null);
  });
});
