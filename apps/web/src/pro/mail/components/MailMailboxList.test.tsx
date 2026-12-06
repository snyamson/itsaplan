import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const setValue = (el: HTMLInputElement | HTMLSelectElement, value: string) =>
  act(() => {
    const proto = el instanceof window.HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(
      new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });

describe('mailboxes', () => {
  it('lists each address, with its name, and marks the one in use here', async () => {
    const { default: MailMailboxList } = await import('./MailMailboxList');
    page.render(
      <MailMailboxList
        mailboxes={[
          { id: 'a', address: 'me@mail.test', displayName: 'Me', current: true },
          { id: 'b', address: 'sales@mail.test', displayName: null, current: false },
        ]}
      />,
    );
    const rows = Array.from(document.querySelectorAll('li'));
    assert.equal(rows.length, 2);
    assert.ok(rows[0]!.textContent!.includes('me@mail.test'));
    assert.ok(rows[0]!.textContent!.includes('Me'));
    assert.ok(rows[0]!.textContent!.includes(words.inUse));
    assert.ok(!rows[1]!.textContent!.includes(words.inUse));
  });

  it('makes a new one from a name, a domain of yours and a sender name', async () => {
    const { default: MailNewMailboxForm } = await import('./MailNewMailboxForm');
    const made: object[] = [];
    page.render(
      <MailNewMailboxForm
        domains={[
          { id: 'd1', hostname: 'mail.test' },
          { id: 'd2', hostname: 'other.test' },
        ]}
        creating={false}
        onCreate={(input, reset) => {
          made.push(input);
          reset();
        }}
      />,
    );
    setValue(document.querySelector('[name="localPart"]')!, ' sales ');
    setValue(document.querySelector('[name="domainId"]')!, 'd2');
    setValue(document.querySelector('[name="displayName"]')!, 'Sales team');
    page.click(page.button(words.createMailbox));
    assert.deepEqual(made, [{ localPart: 'sales', domainId: 'd2', displayName: 'Sales team' }]);
  });

  it('cannot make one without a name', async () => {
    const { default: MailNewMailboxForm } = await import('./MailNewMailboxForm');
    page.render(
      <MailNewMailboxForm
        domains={[{ id: 'd1', hostname: 'mail.test' }]}
        creating={false}
        onCreate={() => {}}
      />,
    );
    assert.equal(page.button(words.createMailbox).disabled, true);
  });
});
