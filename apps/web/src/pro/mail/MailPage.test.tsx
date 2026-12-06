import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { mailTestDom, words } from './utils/mailTestDom';

let page: Awaited<ReturnType<typeof mailTestDom>>;
const originalFetch = globalThis.fetch;
let reachable: boolean;
beforeEach(async () => {
  page = await mailTestDom();
  reachable = true;
  globalThis.fetch = (async (url: string) => {
    const path = new URL(url).pathname;
    if (path === '/mail/status') {
      return Response.json({ configured: true, linked: { email: 'a@mail.test' }, reachable });
    }
    if (path === '/mail/folders') {
      const inbox = { id: 'i', name: 'Inbox', role: 'inbox', unread: 0, total: 0 };
      return Response.json({ address: 'a@mail.test', name: 'A', folders: [inbox] });
    }
    if (path === '/mail/settings') {
      return Response.json({
        mailbox: { id: 'i', address: 'a@mail.test', displayName: null, signature: null },
      });
    }
    return Response.json({ items: [], nextCursor: null });
  }) as typeof fetch;
});
afterEach(() => {
  page.done();
  globalThis.fetch = originalFetch;
});

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

describe('MailPage', () => {
  it('keeps the open mailbox when the mail service drops out for a moment', async () => {
    const { default: MailPage } = await import('./MailPage');
    const client = new QueryClient();
    page.render(
      <QueryClientProvider client={client}>
        <MailPage />
      </QueryClientProvider>,
    );
    for (let tries = 0; !page.text().includes(words.write); tries += 1) {
      assert.ok(tries < 200, 'the mailbox never showed');
      await settle();
    }
    reachable = false;
    await act(() => client.refetchQueries({ queryKey: ['mail', 'status'] }));
    await settle();
    assert.ok(page.text().includes(words.write));
    assert.ok(page.text().includes(words.unavailable));
  });
});
