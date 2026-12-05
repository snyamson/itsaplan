import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
const originalFetch = globalThis.fetch;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => {
  page.done();
  globalThis.fetch = originalFetch;
});

describe('viewing a PDF attachment', () => {
  it('opens its tab at the press, before the file has arrived, with no way back', async () => {
    const { default: MailAttachment } = await import('./MailAttachment');
    // The file never arrives: a tab opened later than the press would be blocked.
    globalThis.fetch = (() => new Promise<Response>(() => {})) as unknown as typeof fetch;
    const tab = { opener: 'app' as string | null };
    let opened = 0;
    window.open = (() => {
      opened += 1;
      return tab as unknown as Window;
    }) as typeof window.open;
    page.render(
      <ul>
        <MailAttachment
          file={{
            blobId: 'att~1',
            name: 'paper.pdf',
            type: 'application/pdf',
            size: 10,
            inlineCid: null,
          }}
        />
      </ul>,
    );
    page.click(page.button(words.preview));
    assert.equal(opened, 1);
    assert.equal(tab.opener, null);
  });
});
