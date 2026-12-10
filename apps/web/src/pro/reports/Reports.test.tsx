import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { JSDOM } from 'jsdom';
import { cloudMessages } from '../messages';

// The report tabs as a person reads them, over answers served in place of the api.
let dom: JSDOM;
let root: Root;
const previous = new Map<string, PropertyDescriptor | undefined>();
const realFetch = globalThis.fetch;
const asked: string[] = [];
let time: Record<string, unknown> = {};

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

async function until(text: string) {
  for (let i = 0; i < 100; i += 1) {
    if (document.body.textContent!.includes(text)) return;
    await wait(50);
  }
  assert.fail(`Never showed: ${text}. Shown: ${document.body.textContent}`);
}

const answers: Record<string, unknown> = {
  '/analytics/stats': {
    open: 7,
    inProgress: 3,
    backlog: 4,
    overdue: 2,
    unassigned: 1,
    closedLast7d: 5,
  },
  '/analytics/breakdown?by=status': [{ key: 'todo', label: 'Todo', count: 4, color: null }],
  '/analytics/throughput?weeks=8': [{ week: '2026-11-30', created: 6, closed: 3 }],
};

before(() => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://desk.test', pretendToBeVisual: true });
  dom.window.__ITSAPLAN_ENV__ = { apiUrl: 'https://api.test', privacyUrl: '', termsUrl: '' };
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    HTMLFormElement: dom.window.HTMLFormElement,
    DocumentFragment: dom.window.DocumentFragment,
    ShadowRoot: dom.window.ShadowRoot,
    SVGElement: dom.window.SVGElement,
    Event: dom.window.Event,
    CustomEvent: dom.window.CustomEvent,
    KeyboardEvent: dom.window.KeyboardEvent,
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    Element: dom.window.Element,
    Node: dom.window.Node,
    MutationObserver: dom.window.MutationObserver,
    getComputedStyle: dom.window.getComputedStyle.bind(dom.window),
    requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window),
    cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window),
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const path = String(input).replace(/^.*\/projects\/MKT/, '');
    asked.push(path);
    const body = path.startsWith('/reports/time') ? time : answers[path];
    return new Response(JSON.stringify(body ?? null), {
      status: body === undefined ? 404 : 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
});

after(() => {
  globalThis.fetch = realFetch;
  dom.window.close();
  for (const [key, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

async function show(element: React.ReactElement) {
  const { createRoot } = await import('react-dom/client');
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  await act(async () =>
    root.render(
      <NextIntlClientProvider locale="en" timeZone="UTC" messages={cloudMessages}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          {element}
        </QueryClientProvider>
      </NextIntlClientProvider>,
    ),
  );
}

describe('the project report tabs', () => {
  it('shows the counts, the issues by status and the weeks of the overview', async () => {
    const { default: ReportsOverview } = await import('./ReportsOverview');
    await show(<ReportsOverview projectKey="MKT" />);
    await until('Closed in 7 days');
    await until('6 created · 3 closed');
    assert.ok(document.body.textContent!.includes('Todo'));
    await act(async () => root.unmount());
  });

  it('shows the cycle time, the columns and the logged time over the window', async () => {
    time = {
      days: 30,
      completed: 2,
      cycleTimeDays: 3.5,
      columns: [{ columnId: 1, name: 'In Review', days: 1.5 }],
      logged: [{ userId: 'u1', name: 'Ada', minutes: 150 }],
    };
    const { default: ReportsTime } = await import('./ReportsTime');
    await show(<ReportsTime projectKey="MKT" />);
    await until('In Review');
    await until('Ada');
    assert.ok(document.body.textContent!.includes('2h'));
    assert.ok(asked.includes('/reports/time?days=30'));
    await act(async () => root.unmount());
  });

  it('says why a column list is empty', async () => {
    time = { days: 30, completed: 2, cycleTimeDays: null, columns: [], logged: [] };
    const { default: ReportsTime } = await import('./ReportsTime');
    await show(<ReportsTime projectKey="MKT" />);
    await until('never passed through a started column');
    await act(async () => root.unmount());
    time = { days: 30, completed: 0, cycleTimeDays: null, columns: [], logged: [] };
    await show(<ReportsTime projectKey="MKT" />);
    await until('No issues were completed in this window.');
    await act(async () => root.unmount());
  });
});
