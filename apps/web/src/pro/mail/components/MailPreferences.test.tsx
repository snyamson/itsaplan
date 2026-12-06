import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';
import type { PreferencesPatch } from '../services/mailSettings.service';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const preferences = {
  undoSendSeconds: 10,
  spamProtection: true,
  trashDays: 45,
  remoteContent: 'ask',
  fullAddresses: false,
};
const el = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;

describe('MailPreferences', () => {
  it('saves each choice as it is made, and keeps a retention set elsewhere', async () => {
    const { default: MailPreferences } = await import('./MailPreferences');
    const patches: PreferencesPatch[] = [];
    page.render(
      <MailPreferences
        preferences={preferences}
        limits={{ attachmentMaxMb: 25 }}
        onChange={(patch) => patches.push(patch)}
      />,
    );
    assert.equal(el<HTMLSelectElement>('trashDays').value, '45');
    assert.ok(page.text().includes('25 MB'));
    assert.equal(el<HTMLSelectElement>('undoSendSeconds').value, '10');
    page.choose(el<HTMLSelectElement>('undoSendSeconds'), '30');
    page.click(el('spamProtection'));
    page.choose(el<HTMLSelectElement>('remoteContent'), 'allow');
    page.choose(el<HTMLSelectElement>('trashDays'), 'never');
    page.choose(el<HTMLSelectElement>('trashDays'), '90');
    assert.deepEqual(patches, [
      { undoSendSeconds: 30 },
      { spamProtection: false },
      { remoteContent: 'allow' },
      { trashDays: null },
      { trashDays: 90 },
    ]);
    assert.ok(page.text().includes(words.remoteAsk));
  });
});
