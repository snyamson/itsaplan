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

describe('the vacation reply', () => {
  const off = {
    enabled: false,
    subject: '',
    body: '',
    html: null,
    start: null,
    end: null,
    contactsOnly: false,
  };
  const renderForm = async (autoReply: object, saved: object[]) => {
    const { default: MailVacationForm } = await import('./MailVacationForm');
    page.render(
      <MailVacationForm
        autoReply={{ ...off, ...autoReply }}
        saving={false}
        onSave={(reply) => saved.push(reply)}
      />,
    );
    await act(async () => {});
  };

  it('asks for the days, subject, message and contacts choice only once it is on', async () => {
    const saved: object[] = [];
    await renderForm({}, saved);
    for (const name of [
      'autoReplyStart',
      'autoReplyEnd',
      'autoReplySubject',
      'autoReplyContactsOnly',
    ]) {
      assert.equal(document.querySelector(`[name="${name}"]`), null, name);
    }
    act(() => field('autoReplyOn').click());
    type(field('autoReplySubject'), 'Away');
    type(field('autoReplyStart'), '2026-07-01');
    type(field('autoReplyEnd'), '2026-07-10');
    act(() => field('autoReplyContactsOnly').click());
    assert.ok(document.querySelector('[role="textbox"]'));
    page.click(page.button(words.save));
    assert.deepEqual(saved, [
      {
        enabled: true,
        subject: 'Away',
        body: '',
        html: '<p></p>',
        start: new Date(2026, 6, 1).toISOString(),
        end: new Date(2026, 6, 10, 23, 59, 59, 999).toISOString(),
        contactsOnly: true,
      },
    ]);
  });

  it('shows what was saved, and keeps the formatted message and the text as they were', async () => {
    const saved: object[] = [];
    await renderForm(
      {
        enabled: true,
        subject: 'Away',
        body: 'Back soon',
        html: '<p><strong>Back soon</strong></p>',
        start: new Date(2026, 6, 1).toISOString(),
        end: new Date(2026, 6, 10, 23, 59, 59, 999).toISOString(),
      },
      saved,
    );
    assert.equal(field('autoReplyStart').value, '2026-07-01');
    assert.equal(field('autoReplyEnd').value, '2026-07-10');
    assert.equal(document.querySelector('[role="textbox"]')!.textContent, 'Back soon');
    page.click(page.button(words.save));
    assert.deepEqual(saved[0], {
      enabled: true,
      subject: 'Away',
      body: 'Back soon',
      html: '<p><strong>Back soon</strong></p>',
      start: new Date(2026, 6, 1).toISOString(),
      end: new Date(2026, 6, 10, 23, 59, 59, 999).toISOString(),
      contactsOnly: false,
    });
  });

  it('shows an old plain message in the editor, and takes the days away when they are cleared', async () => {
    const saved: object[] = [];
    await renderForm(
      {
        enabled: true,
        subject: 'S',
        body: 'Line one\nLine two',
        start: new Date(2026, 6, 1).toISOString(),
      },
      saved,
    );
    assert.equal(document.querySelectorAll('[role="textbox"] p').length, 2);
    type(field('autoReplyStart'), '');
    page.click(page.button(words.save));
    assert.deepEqual(saved[0], {
      enabled: true,
      subject: 'S',
      body: 'Line one\nLine two',
      html: '<p>Line one</p><p>Line two</p>',
      start: null,
      end: null,
      contactsOnly: false,
    });
  });

  it('cannot be saved when the last day is before the first, and says so', async () => {
    const saved: object[] = [];
    await renderForm({ enabled: true, subject: 'S', body: 'B' }, saved);
    type(field('autoReplyStart'), '2026-07-10');
    type(field('autoReplyEnd'), '2026-07-01');
    assert.ok(page.text().includes(words.lastDayBeforeFirst));
    assert.equal(page.button(words.save).disabled, true);
    assert.deepEqual(saved, []);
  });
});
