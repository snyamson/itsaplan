import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const field = (name: string) =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(() => {
    const proto = el instanceof window.HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
  });

describe('the sender name', () => {
  it('shows the address, and saves the name you give it', async () => {
    const { default: MailSenderForm } = await import('./MailSenderForm');
    const saved: string[] = [];
    page.render(
      <MailSenderForm
        address="me@mail.test"
        displayName="Me"
        saving={false}
        onSave={(name) => saved.push(name)}
      />,
    );
    assert.ok(page.text().includes('me@mail.test'));
    assert.equal(field('displayName').value, 'Me');
    type(field('displayName'), ' Me Too ');
    page.click(page.button(words.save));
    assert.deepEqual(saved, ['Me Too']);
  });
});

describe('the auto-reply of a mailbox', () => {
  it('asks for a subject and a message only once it is on', async () => {
    const { default: MailVacationForm } = await import('./MailVacationForm');
    const saved: object[] = [];
    page.render(
      <MailVacationForm
        autoReply={{ enabled: false, subject: '', body: '' }}
        saving={false}
        onSave={(reply) => saved.push(reply)}
      />,
    );
    assert.equal(document.querySelector('[name="autoReplySubject"]'), null);
    act(() => field('autoReplyOn').click());
    type(field('autoReplySubject'), 'Away');
    type(field('autoReplyBody'), 'Back soon');
    page.click(page.button(words.save));
    assert.deepEqual(saved, [{ enabled: true, subject: 'Away', body: 'Back soon' }]);
  });
});

describe('the signature', () => {
  it('shows an old HTML signature as text and saves what you type as text', async () => {
    const { default: MailSignatureForm } = await import('./MailSignatureForm');
    const saved: string[] = [];
    page.render(
      <MailSignatureForm
        signature="<p>Best,</p><p>Me</p>"
        saving={false}
        onSave={(text) => saved.push(text)}
      />,
    );
    assert.equal(field('signature').value, 'Best,\nMe');
    type(field('signature'), 'Regards');
    page.click(page.button(words.save));
    assert.deepEqual(saved, ['Regards']);
  });
});
