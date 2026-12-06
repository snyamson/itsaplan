import assert from 'node:assert/strict';
import { act, type ReactNode } from 'react';
import type { Root } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { JSDOM } from 'jsdom';
import { cloudMessages } from '../../messages';

const GLOBALS = [
  'window',
  'document',
  'navigator',
  'Node',
  'Element',
  'HTMLElement',
  'HTMLInputElement',
  'HTMLSelectElement',
  'HTMLTextAreaElement',
  'Event',
  'MouseEvent',
  'MutationObserver',
  'getComputedStyle',
  'KeyboardEvent',
  'DOMParser',
] as const;

// Functions of the window that the editor calls on their own.
const CALLS = ['requestAnimationFrame', 'cancelAnimationFrame'] as const;

export const words = cloudMessages.pro.mail;

// A page to render a mail component into, in English.
export async function mailTestDom() {
  const originals = new Map(
    [...GLOBALS, ...CALLS, 'IS_REACT_ACT_ENVIRONMENT'].map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  );
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true });
  for (const name of GLOBALS) {
    const value = name === 'window' ? dom.window : dom.window[name as keyof typeof dom.window];
    const bound =
      name === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : value;
    Object.defineProperty(globalThis, name, { configurable: true, value: bound });
  }
  for (const name of CALLS) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: dom.window[name].bind(dom.window),
    });
  }
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', {
    configurable: true,
    value: true,
  });
  Object.defineProperty(dom.window, '__ITSAPLAN_ENV__', {
    value: { apiUrl: 'https://api.test', privacyUrl: '', termsUrl: '' },
  });
  // The editor measures text, which a page with no screen cannot do: it gets empty answers.
  const none = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
  Object.assign(dom.window.Range.prototype, {
    getClientRects: () => [],
    getBoundingClientRect: () => none,
  });
  Object.assign(dom.window.Element.prototype, { getClientRects: () => [] });
  const { createRoot } = await import('react-dom/client');
  const root: Root = createRoot(dom.window.document.querySelector('#root')!);

  return {
    render: (element: ReactNode) =>
      act(() =>
        root.render(
          <NextIntlClientProvider locale="en" messages={cloudMessages} timeZone="UTC">
            {element}
          </NextIntlClientProvider>,
        ),
      ),
    text: () => dom.window.document.body.textContent ?? '',
    button: (label: string) => {
      const found = Array.from(dom.window.document.querySelectorAll('button')).find(
        (button) => button.textContent === label || button.getAttribute('aria-label') === label,
      );
      assert.ok(found, `button ${label}`);
      return found as HTMLButtonElement;
    },
    click: (element: HTMLElement) => act(() => element.click()),
    choose: (select: HTMLSelectElement, value: string) =>
      act(() => {
        select.value = value;
        select.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
      }),
    done: async () => {
      act(() => root.unmount());
      // An editor tears itself down a moment after it is unmounted.
      await new Promise((resolve) => setTimeout(resolve, 20));
      dom.window.close();
      for (const [name, descriptor] of originals) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}
