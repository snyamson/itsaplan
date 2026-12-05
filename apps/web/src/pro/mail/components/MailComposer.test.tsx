import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
const originalFetch = globalThis.fetch;
let calls: { method: string; path: string; body: Record<string, unknown> }[];
let answerSend: (response: Response) => void;
let closed: number;

beforeEach(async () => {
  page = await mailTestDom();
  calls = [];
  closed = 0;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({
      method: init?.method ?? 'GET',
      path,
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    if (path === '/mail/send') return new Promise<Response>((resolve) => (answerSend = resolve));
    return Response.json({ id: 'd1', attachments: [] });
  }) as typeof fetch;
});
afterEach(() => {
  page.done();
  globalThis.fetch = originalFetch;
});

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
async function until(done: () => boolean) {
  for (let tries = 0; !done(); tries += 1) {
    assert.ok(tries < 250, 'timed out');
    await settle();
  }
}
const sent = () => calls.some((call) => call.path === '/mail/send');

async function render(extra: object = {}) {
  const { default: MailComposer } = await import('./MailComposer');
  const seed = {
    to: 'ama@mail.test',
    cc: '',
    bcc: '',
    subject: '',
    text: 'Hello',
    quoted: '',
    inReplyTo: 'a@mail.test',
    attachments: [],
    ...extra,
  };
  page.render(
    <QueryClientProvider client={new QueryClient()}>
      <MailComposer seed={seed} onClose={() => (closed += 1)} />
    </QueryClientProvider>,
  );
}

describe('MailComposer', () => {
  it('saves the draft, then sends it once, whatever you press meanwhile', async () => {
    await render();
    page.click(page.button(words.send));
    await until(sent);
    assert.equal(page.button(words.send).disabled, true);
    page.click(page.button(words.send));
    await settle();
    assert.deepEqual(
      calls.map((call) => `${call.method} ${call.path}`),
      ['POST /mail/drafts', 'POST /mail/send'],
    );
    assert.equal(calls[0]!.body.inReplyTo, 'a@mail.test');
    assert.equal(calls[0]!.body.subject, words.noSubject);
    assert.equal(calls[0]!.body.html, '<div>Hello</div>');
    assert.equal(calls[1]!.body.draftId, 'd1');

    answerSend(Response.json({ id: 'm1', scheduled: false }));
    await until(() => closed > 0);
    assert.equal(closed, 1);
  });

  it('stays open and says why when sending fails', async () => {
    await render();
    page.click(page.button(words.send));
    await until(sent);
    answerSend(Response.json({ error: 'The mail may have been sent' }, { status: 504 }));
    await until(() => page.text().includes('The mail may have been sent'));
    assert.equal(closed, 0);
    assert.ok(page.text().includes('The mail may have been sent'));
    assert.equal(page.button(words.send).disabled, false);
  });

  it('does not send without anyone to send to', async () => {
    await render({ to: '' });
    assert.equal(page.button(words.send).disabled, true);
  });

  it('removes a saved draft when discarded', async () => {
    await render({ draftId: 'd9' });
    page.click(page.button(words.discard));
    await until(() => closed > 0);
    assert.deepEqual(
      calls.filter((call) => call.method === 'DELETE').map((call) => call.path),
      ['/mail/drafts/d9'],
    );
    assert.equal(closed, 1);
  });
});
