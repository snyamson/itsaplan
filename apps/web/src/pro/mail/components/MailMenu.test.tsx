import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { mailTestDom } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const items = () => Array.from(document.querySelectorAll('[role="menuitem"]'));

async function render(picked: string[]) {
  const { default: MailMenu } = await import('./MailMenu');
  const { default: MailMenuItem } = await import('./MailMenuItem');
  page.render(
    <div>
      <p id="outside">outside</p>
      <MailMenu label="Menu" icon={<span>i</span>}>
        {(close) => (
          <MailMenuItem
            onSelect={() => {
              picked.push('one');
              close();
            }}
          >
            One
          </MailMenuItem>
        )}
      </MailMenu>
    </div>,
  );
}

describe('MailMenu', () => {
  it('opens from its button, runs a choice and closes', async () => {
    const picked: string[] = [];
    await render(picked);
    assert.equal(items().length, 0);
    page.click(page.button('Menu'));
    assert.equal(items().length, 1);
    assert.equal(page.button('Menu').getAttribute('aria-expanded'), 'true');
    page.click(items()[0] as HTMLElement);
    assert.deepEqual(picked, ['one']);
    assert.equal(items().length, 0);
  });

  it('closes on Escape and on a press anywhere else', async () => {
    await render([]);
    page.click(page.button('Menu'));
    act(() => {
      document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    assert.equal(items().length, 0);
    page.click(page.button('Menu'));
    act(() => {
      document
        .getElementById('outside')!
        .dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }));
    });
    assert.equal(items().length, 0);
  });
});
