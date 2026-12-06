import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const item = (label: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (entry) => entry.textContent === label,
  )!;

async function render(disabled = false) {
  const { default: MailSendButton } = await import('./MailSendButton');
  const sent: (string | undefined)[] = [];
  let picked = 0;
  page.render(
    <MailSendButton
      disabled={disabled}
      onSend={(at) => sent.push(at)}
      onPick={() => (picked += 1)}
    />,
  );
  return { sent, picked: () => picked };
}

describe('MailSendButton', () => {
  it('sends now from the button, and later from the arrow beside it', async () => {
    const { sent, picked } = await render();
    page.click(page.button(words.send));
    assert.deepEqual(sent, [undefined]);

    page.click(page.button(words.sendOptions));
    for (const label of [
      words.snoozeLater,
      words.snoozeTomorrow,
      words.snoozeWeek,
      words.snoozePick,
    ]) {
      assert.ok(item(label), label);
    }
    page.click(item(words.snoozeTomorrow));
    const when = new Date(sent[1]!);
    assert.equal(when.getHours(), 8);
    assert.ok(when.getTime() > Date.now());

    page.click(page.button(words.sendOptions));
    page.click(item(words.snoozePick));
    assert.equal(picked(), 1);
    assert.equal(sent.length, 2);
  });

  it('cannot send while it is disabled', async () => {
    await render(true);
    assert.equal(page.button(words.send).disabled, true);
    assert.equal(page.button(words.sendOptions).disabled, true);
  });
});
