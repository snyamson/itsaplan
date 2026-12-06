import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const select = () => document.querySelector<HTMLSelectElement>('select')!;

describe('MailSnooze', () => {
  it('snoozes to a preset time as soon as it is chosen', async () => {
    const { default: MailSnooze } = await import('./MailSnooze');
    const chosen: string[] = [];
    page.render(<MailSnooze disabled={false} onSnooze={(until) => chosen.push(until)} />);
    page.choose(select(), 'tomorrow');
    assert.equal(chosen.length, 1);
    const when = new Date(chosen[0]!);
    assert.equal(when.getHours(), 8);
    assert.ok(when.getTime() > Date.now());
  });

  it('takes a time of your own, but only one in the future', async () => {
    const { default: MailSnooze } = await import('./MailSnooze');
    const chosen: string[] = [];
    page.render(<MailSnooze disabled={false} onSnooze={(until) => chosen.push(until)} />);
    page.choose(select(), 'pick');
    const input = document.querySelector<HTMLInputElement>('input[type="datetime-local"]')!;
    const set = (value: string) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
          input,
          value,
        );
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
      });
    set('2000-01-01T09:00');
    assert.equal(page.button(words.snooze).disabled, true);
    set('2999-01-01T09:00');
    page.click(page.button(words.snooze));
    assert.equal(new Date(chosen[0]!).getFullYear(), 2999);
  });
});
