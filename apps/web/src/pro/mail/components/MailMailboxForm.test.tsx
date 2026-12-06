import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { mailTestDom, words } from '../utils/mailTestDom';
import type { MailboxPatch } from '../services/mailSettings.service';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const mailbox = {
  id: 'm',
  address: 'me@mail.test',
  displayName: 'Me',
  signature: '<p>Best,</p><p>Me</p>',
  autoReply: { enabled: false, subject: '', body: '' },
};

const field = (name: string) =>
  document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;

describe('MailMailboxForm', () => {
  it('shows an old HTML signature as text and saves what you typed as text', async () => {
    const { default: MailMailboxForm } = await import('./MailMailboxForm');
    const saved: MailboxPatch[] = [];
    page.render(
      <MailMailboxForm mailbox={mailbox} saving={false} onSave={(patch) => saved.push(patch)} />,
    );
    assert.equal(field('signature').value, 'Best,\nMe');
    assert.equal(field('displayName').value, 'Me');
    assert.equal(document.querySelector('[name="autoReplySubject"]'), null);
    act(() => field('autoReplyOn').click());
    assert.ok(field('autoReplySubject'));
    page.click(page.button(words.save));
    assert.deepEqual(saved, [
      {
        displayName: 'Me',
        signature: 'Best,\nMe',
        autoReply: { enabled: true, subject: '', body: '' },
      },
    ]);
  });
});
