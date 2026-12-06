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
let failCreates: number;
let answerDetach: (response: Response) => void;

beforeEach(async () => {
  page = await mailTestDom();
  calls = [];
  closed = 0;
  failCreates = 0;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    calls.push({
      method: init?.method ?? 'GET',
      path,
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    if (path === '/mail/drafts' && failCreates > 0) {
      failCreates -= 1;
      return Response.json({ error: 'offline' }, { status: 502 });
    }
    if (path.includes('/attachments/') && init?.method === 'DELETE') {
      return new Promise<Response>((resolve) => (answerDetach = resolve));
    }
    if (path === '/mail/templates' && (init?.method ?? 'GET') === 'GET') {
      return Response.json([{ id: 't1', title: 'Thanks', text: 'Thank you for your mail.' }]);
    }
    if (path === '/mail/templates') return Response.json({ id: 't2' }, { status: 201 });
    if (path === '/mail/scheduled/late/cancel') {
      return Response.json({ error: 'This message is already being sent' }, { status: 409 });
    }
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
      // Reading the saved replies is not part of saving and sending.
      calls
        .filter((call) => call.path !== '/mail/templates')
        .map((call) => `${call.method} ${call.path}`),
      ['POST /mail/drafts', 'POST /mail/send'],
    );
    assert.equal(calls.find((call) => call.path === '/mail/drafts')!.body.inReplyTo, 'a@mail.test');
    assert.equal(calls.find((call) => call.path === '/mail/drafts')!.body.subject, words.noSubject);
    assert.equal(calls.find((call) => call.path === '/mail/drafts')!.body.html, '<div>Hello</div>');
    assert.equal(calls.find((call) => call.path === '/mail/send')!.body.draftId, 'd1');

    answerSend(Response.json({ id: 'm1', scheduled: false }));
    await until(() => closed > 0);
    assert.equal(closed, 1);
  });

  it('asks for a reminder when no reply comes, only if you chose one', async () => {
    await render();
    page.choose(document.querySelector<HTMLSelectElement>('select[name="followUp"]')!, '3');
    page.click(page.button(words.send));
    await until(sent);
    assert.equal(calls.find((call) => call.path === '/mail/send')!.body.followUpDays, 3);
  });

  it('puts a saved reply into the message and saves the message as a reply', async () => {
    await render({ text: 'Hi\n' });
    await until(() => !!document.querySelector('select[name="template"] option[value="t1"]'));
    page.choose(document.querySelector<HTMLSelectElement>('select[name="template"]')!, 't1');
    assert.equal(document.querySelector('textarea')!.value, 'Thank you for your mail.\nHi\n');
    page.click(page.button(words.saveTemplate));
    const input = document.querySelector<HTMLInputElement>('input[name="templateTitle"]')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
        input,
        'Greeting',
      );
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    page.click(page.button(words.save));
    await until(() =>
      calls.some((call) => call.method === 'POST' && call.path === '/mail/templates'),
    );
    assert.deepEqual(
      calls.find((call) => call.method === 'POST' && call.path === '/mail/templates')!.body,
      {
        title: 'Greeting',
        text: 'Thank you for your mail.\nHi\n',
      },
    );
  });

  it('sits docked in a corner, folds down to its title bar, and opens out to a large window', async () => {
    await render();
    const window = () => document.querySelector<HTMLElement>('[data-size]')!;
    const body = () => document.querySelector<HTMLElement>('[data-composer-body]')!;
    assert.equal(window().dataset.size, 'docked');
    assert.equal(body().hasAttribute('hidden'), false);

    page.click(page.button(words.minimize));
    assert.equal(window().dataset.size, 'minimized');
    assert.equal(body().hasAttribute('hidden'), true);
    // What was typed stays while it is folded away.
    assert.equal(document.querySelector('textarea')!.value, 'Hello');
    page.click(page.button(words.restore));
    assert.equal(window().dataset.size, 'docked');

    page.click(page.button(words.expand));
    assert.equal(window().dataset.size, 'expanded');
    page.click(page.button(words.shrink));
    assert.equal(window().dataset.size, 'docked');

    page.click(page.button(words.close));
    assert.equal(closed, 1);
  });

  it('says what you are writing, and keeps the quoted original out of the way until asked', async () => {
    await render({ quoted: '<blockquote data-quote><p>Original</p></blockquote>', inReplyTo: 'x' });
    assert.equal(document.querySelector('h2')!.textContent, words.reply);
    assert.equal(document.querySelector('iframe'), null);
    page.click(page.button(words.showQuoted));
    assert.ok(document.querySelector('iframe')!.getAttribute('srcdoc')!.includes('Original'));
    page.click(page.button(words.hideQuoted));
    assert.equal(document.querySelector('iframe'), null);
  });

  it('is headed "New message" when it starts from nothing', async () => {
    await render({ inReplyTo: undefined });
    assert.equal(document.querySelector('h2')!.textContent, words.newMessage);
  });

  it('lets a sent message be taken back while the engine is still holding it', async () => {
    const { toast } = await import('sonner');
    const shown: {
      message: unknown;
      data?: { duration?: number; action?: { label: string; onClick: () => void } };
    }[] = [];
    const original = toast.success;
    toast.success = ((message: unknown, data?: never) => {
      shown.push({ message, data });
      return original(message as string, data);
    }) as typeof toast.success;
    try {
      await render();
      page.click(page.button(words.send));
      await until(sent);
      answerSend(Response.json({ id: 'm1', scheduled: false, undoMs: 15_000 }));
      await until(() => closed > 0);
      const notice = shown.find((entry) => entry.message === words.sentToast);
      assert.ok(notice, 'a notice');
      assert.equal(notice.data?.duration, 15_000);
      assert.equal(notice.data?.action?.label, words.undo);
      notice.data!.action!.onClick();
      await until(() =>
        calls.some((call) => call.method === 'POST' && call.path === '/mail/scheduled/m1/cancel'),
      );
    } finally {
      toast.success = original;
    }
  });

  it('says it is too late when the engine has already sent the message', async () => {
    const { toast } = await import('sonner');
    const shown: { message: unknown; data?: { action?: { onClick: () => void } } }[] = [];
    const originalSuccess = toast.success;
    const originalError = toast.error;
    const errors: unknown[] = [];
    toast.success = ((message: unknown, data?: never) => {
      shown.push({ message, data });
      return originalSuccess(message as string, data);
    }) as typeof toast.success;
    toast.error = ((message: unknown) => {
      errors.push(message);
      return originalError(message as string);
    }) as typeof toast.error;
    try {
      await render();
      page.click(page.button(words.send));
      await until(sent);
      answerSend(Response.json({ id: 'late', scheduled: false, undoMs: 1000 }));
      await until(() => closed > 0);
      shown.find((entry) => entry.message === words.sentToast)!.data!.action!.onClick();
      await until(() => errors.length > 0);
      assert.deepEqual(errors, [words.undoLate]);
    } finally {
      toast.success = originalSuccess;
      toast.error = originalError;
    }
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

  it('still saves on leaving after a save failed during Send', async () => {
    failCreates = 1;
    await render();
    page.click(page.button(words.send));
    await until(() => page.text().includes('offline'));
    page.render(null);
    await until(() => calls.filter((call) => call.path === '/mail/drafts').length === 2);
  });

  it('says a send failed even after you have left the composer', async () => {
    const { toast } = await import('sonner');
    await render();
    page.click(page.button(words.send));
    await until(sent);
    page.render(null);
    answerSend(Response.json({ error: 'Recipient refused' }, { status: 409 }));
    await until(() =>
      toast.getHistory().some((entry) => 'title' in entry && entry.title === 'Recipient refused'),
    );
  });

  it('cannot send while a file is still being removed', async () => {
    await render({ draftId: 'd9', attachments: [{ id: 'f1', name: 'a.txt', type: 't', size: 1 }] });
    page.click(document.querySelector<HTMLElement>('[aria-label="Remove a.txt"]')!);
    await until(() => calls.some((call) => call.method === 'DELETE'));
    assert.equal(page.button(words.send).disabled, true);
    answerDetach(new Response(null, { status: 204 }));
  });

  it('sends a draft written elsewhere as it was, unless you change the text', async () => {
    await render({ draftId: 'd9', subject: 'S', text: 'Bold', kept: '<p><b>Bold</b></p>' });
    page.click(page.button(words.send));
    await until(sent);
    assert.equal(calls.find((call) => call.method === 'PATCH')!.body.html, '<p><b>Bold</b></p>');
  });
});
