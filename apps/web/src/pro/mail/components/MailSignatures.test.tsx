import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mailTestDom, words } from '../utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
const originalFetch = globalThis.fetch;
let calls: { method: string; path: string; body: Record<string, unknown> }[];
let list: {
  signatures: { id: string; name: string; html: string }[];
  newId: string | null;
  replyId: string | null;
};

beforeEach(async () => {
  page = await mailTestDom();
  calls = [];
  list = {
    signatures: [
      { id: 's1', name: 'Work', html: '<p>Ama, Snyamson</p>' },
      { id: 's2', name: 'Personal', html: '<p>Ama</p>' },
    ],
    newId: 's1',
    replyId: null,
  };
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : {} });
    if (path === '/mail/signatures' && method === 'GET') return Response.json(list);
    if (path === '/mail/signatures' && method === 'POST')
      return Response.json({ id: 's3' }, { status: 201 });
    if (method === 'DELETE') return new Response(null, { status: 204 });
    return Response.json({ ok: true });
  }) as typeof fetch;
});
afterEach(async () => {
  await page.done();
  globalThis.fetch = originalFetch;
});

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
async function until(done: () => boolean) {
  for (let tries = 0; !done(); tries += 1) {
    assert.ok(tries < 250, 'timed out');
    await settle();
  }
}
const setValue = (el: HTMLInputElement | HTMLSelectElement, value: string) =>
  act(() => {
    const proto = el instanceof window.HTMLSelectElement ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, value);
    el.dispatchEvent(
      new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
const field = (name: string) =>
  document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!;
const sentTo = (method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path);

async function render() {
  const { default: MailSignatures } = await import('./MailSignatures');
  page.render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MailSignatures />
    </QueryClientProvider>,
  );
  await until(() => !!document.querySelector('[name="signatureName"]'));
}

describe('the signatures of your mail', () => {
  it('lists them, and opens the first with its name and its text', async () => {
    await render();
    const names = Array.from(document.querySelectorAll('[data-signature]')).map(
      (row) => row.textContent,
    );
    assert.deepEqual(names, ['Work', 'Personal']);
    assert.equal((field('signatureName') as HTMLInputElement).value, 'Work');
    assert.equal(document.querySelector('[role="textbox"]')!.textContent, 'Ama, Snyamson');
  });

  it('saves a new name and the formatted text of the open signature', async () => {
    await render();
    setValue(field('signatureName') as HTMLInputElement, ' Office ');
    page.click(page.button(words.save));
    await until(() => sentTo('PATCH', '/mail/signatures/s1').length > 0);
    assert.deepEqual(sentTo('PATCH', '/mail/signatures/s1')[0]!.body, {
      name: 'Office',
      html: '<p>Ama, Snyamson</p>',
    });
  });

  it('adds a signature, and opens it to write', async () => {
    await render();
    page.click(page.button(words.newSignature));
    await until(() => sentTo('POST', '/mail/signatures').length > 0);
    assert.deepEqual(sentTo('POST', '/mail/signatures')[0]!.body, {
      name: words.newSignature,
      html: '<p></p>',
    });
  });

  it('removes the open signature only after you confirm', async () => {
    await render();
    page.click(page.button(words.deleteSignature));
    assert.equal(sentTo('DELETE', '/mail/signatures/s1').length, 0);
    page.click(page.button(words.confirmRemove));
    await until(() => sentTo('DELETE', '/mail/signatures/s1').length > 0);
  });

  it('chooses which signature goes into new messages and which into replies', async () => {
    await render();
    assert.equal(field('signatureForNew').value, 's1');
    assert.equal(field('signatureForReplies').value, '');
    setValue(field('signatureForReplies'), 's2');
    await until(() => sentTo('PATCH', '/mail/signature-defaults').length > 0);
    assert.deepEqual(sentTo('PATCH', '/mail/signature-defaults')[0]!.body, {
      newId: 's1',
      replyId: 's2',
    });
  });
});
