import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { mailTestDom, words } from '../utils/mailTestDom';
import type { MailDomain } from '../services/mailSettings.service';

let page: Awaited<ReturnType<typeof mailTestDom>>;
beforeEach(async () => void (page = await mailTestDom()));
afterEach(() => page.done());

const domain: MailDomain = {
  id: 'd1',
  hostname: 'mail.test',
  status: 'active',
  receiving: 'cloudflare',
  sending: 'resend',
  missingRouting: [],
  checks: [
    { record: 'mx', label: 'MX', status: 'ok', found: ['10 route.test'] },
    { record: 'spf', label: 'SPF', status: 'missing', found: [] },
    { record: 'dkim', label: 'DKIM', status: 'unknown', found: [] },
    {
      record: 'dmarc',
      label: 'DMARC',
      status: 'ok',
      found: ['v=DMARC1; p=none', 'v=DMARC1; p=reject'],
    },
  ],
};

async function render(extra: Partial<MailDomain> = {}) {
  const { default: MailDomainRow } = await import('./MailDomainRow');
  const calls: [string, boolean][] = [];
  const refusals: ((reason: string) => void)[] = [];
  page.render(
    <MailDomainRow
      domain={{ ...domain, ...extra }}
      busy={false}
      onSetup={(record, replaceMx, onRefused) => {
        calls.push([record, replaceMx]);
        refusals.push(onRefused);
      }}
    />,
  );
  return { calls, refusals };
}

describe('MailDomainRow', () => {
  it('says what each record shows, offers set-up only for a missing one, and warns about two DMARC records', async () => {
    const { calls } = await render();
    const text = page.text();
    assert.ok(text.includes('mail.test'));
    assert.ok(text.includes(words.domainSending.replace('{service}', 'Resend')));
    assert.ok(text.includes(words.recordMissing));
    assert.ok(text.includes(words.recordUnknown));
    assert.ok(text.includes(words.duplicateRecords));
    assert.equal(document.querySelectorAll('button').length, 1);
    page.click(page.button(words.setupRecord));
    assert.deepEqual(calls, [['spf', false]]);
  });

  it('asks before replacing a receiving service, and then sets the record up', async () => {
    const { calls, refusals } = await render();
    page.click(page.button(words.setupRecord));
    const { act } = await import('react');
    act(() => refusals[0]!('Another service receives mail'));
    assert.ok(page.text().includes('Another service receives mail'));
    page.click(page.button(words.replaceMx));
    assert.deepEqual(calls, [
      ['spf', false],
      ['mx', true],
    ]);
  });

  it('says when its records could not be checked', async () => {
    await render({ unchecked: true, checks: [] });
    assert.ok(page.text().includes(words.domainUnchecked));
  });
});
