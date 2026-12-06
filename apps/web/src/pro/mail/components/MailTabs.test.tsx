import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

describe('MailTabs', () => {
  it('shows one tab at a time, marks which, and changes on a press', async () => {
    const { default: MailTabs } = await import('./MailTabs');
    const chosen: string[] = [];
    page.render(
      <MailTabs
        label="Settings"
        tabs={[
          { id: 'a', label: 'First' },
          { id: 'b', label: 'Second' },
        ]}
        value="a"
        onChange={(id) => chosen.push(id)}
      >
        <p>Content of the first</p>
      </MailTabs>,
    );
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
    assert.deepEqual(
      tabs.map((tab) => tab.textContent),
      ['First', 'Second'],
    );
    assert.equal(tabs[0]!.getAttribute('aria-selected'), 'true');
    assert.equal(tabs[1]!.getAttribute('aria-selected'), 'false');
    assert.ok(
      document.querySelector('[role="tabpanel"]')!.textContent!.includes('Content of the first'),
    );
    page.click(tabs[1] as HTMLElement);
    assert.deepEqual(chosen, ['b']);
  });
});
