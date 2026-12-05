import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailNotice', () => {
  it('says the mail service is not available and lets you try again', async () => {
    const { default: MailNotice } = await import('./MailNotice');
    let retries = 0;
    page.render(
      <MailNotice
        status={{ configured: true, linked: { email: 'a@mail.test' }, reachable: false }}
        failed={false}
        onRetry={() => (retries += 1)}
      />,
    );
    assert.ok(page.text().includes(words.unavailable));
    page.click(page.button(words.retry));
    assert.equal(retries, 1);
  });

  it('says when mail is not set up', async () => {
    const { default: MailNotice } = await import('./MailNotice');
    page.render(
      <MailNotice
        status={{ configured: false, linked: null, reachable: false }}
        failed={false}
        onRetry={() => {}}
      />,
    );
    assert.ok(page.text().includes(words.notSetUp));
    assert.equal(document.querySelector('button'), null);
  });
});
