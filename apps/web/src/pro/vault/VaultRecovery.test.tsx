import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { NextIntlClientProvider } from 'next-intl';
import { JSDOM } from 'jsdom';
import { cloudMessages } from '../messages';
import { VaultContext } from './vaultContext';
import { newItem } from './vaultItems';
import { DEFAULT_PREFERENCES } from './vaultPreferences';
import { VaultStore, type VaultStorage } from './vaultStore';
import type { VaultFile } from './vaultCrypto';

// The recovery screens as a person uses them, over a vault held in memory.
let dom: JSDOM;
let root: Root;
let code = '';
const previous = new Map<string, PropertyDescriptor | undefined>();
let file: VaultFile | null = null;
let version = 0;
const storage: VaultStorage = {
  history: async () => [],
  copy: async () => structuredClone(file!),
  read: async () => ({ file: structuredClone(file), version }),
  write: async (next) => {
    file = structuredClone(next);
    return ++version;
  },
};
const store = new VaultStore(storage);

const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

async function until(text: string) {
  for (let i = 0; i < 200; i += 1) {
    if (document.body.textContent!.includes(text)) return;
    await wait(100);
  }
  assert.fail(`Never showed: ${text}. Shown: ${document.body.textContent}`);
}

async function press(label: string) {
  const found = [...document.querySelectorAll('button')].find(
    (button) =>
      button.textContent?.trim() === label ||
      button.getAttribute('aria-label') === (label === 'Settings' ? 'Vault settings' : label),
  );
  assert.ok(found, `Missing button: ${label}`);
  await act(async () => found.click());
}

async function fill(values: string[]) {
  const inputs = [...document.querySelectorAll('input')];
  const setValue = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    'value',
  )!.set!;
  for (const [index, value] of values.entries()) {
    await act(async () => {
      setValue.call(inputs[index], value);
      inputs[index]!.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
  }
}

before(async () => {
  dom = new JSDOM('<div id="root"></div>', { url: 'https://desk.test', pretendToBeVisual: true });
  const globals = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    HTMLInputElement: dom.window.HTMLInputElement,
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

  await store.load();
  code = await store.create('the first master password');
  await store.update(() => ({ items: [newItem({ title: 'Kept entry' })] }));
  store.lock();

  const { createRoot } = await import('react-dom/client');
  const { default: VaultScreens } = await import('./VaultScreens');
  root = createRoot(document.getElementById('root')!);
  await act(async () =>
    root.render(
      <NextIntlClientProvider locale="en" timeZone="UTC" messages={cloudMessages}>
        <VaultContext.Provider
          value={{ store, preferences: DEFAULT_PREFERENCES, setPreferences: () => {} }}
        >
          <VaultScreens failed={false} />
        </VaultContext.Provider>
      </NextIntlClientProvider>,
    ),
  );
});

after(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  for (const [key, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

describe('recovering a vault on screen', () => {
  it('refuses a wrong code, takes the right one and keeps the entries', async () => {
    await until('Unlock your vault');
    await press('Use your recovery code');

    await fill(['00000-00000-00000-00000-00000-00000-00000-00000', 'the second password']);
    await press('Set new password');
    await until('That recovery code does not match this vault.');

    // Typed the way a person copies it from paper.
    await fill([code.toLowerCase().replaceAll('-', ' '), 'the second password']);
    await press('Set new password');
    await until('Kept entry');
  });

  it('then opens with the new password and not the old one', async () => {
    await press('Lock');
    await until('Unlock your vault');
    await fill(['the first master password']);
    await press('Unlock');
    await until('That password does not open this vault.');

    await fill(['the second password']);
    await press('Unlock');
    await until('Kept entry');
  });
});

describe('a recovery code on screen', () => {
  it('is taken off the screen when the vault locks, and says so after the next unlock', async () => {
    await press('Settings');
    await fill(['2', '1', '30', 'the second password']);
    await press('New recovery code');
    await until('Save your recovery code');
    const shown = document.querySelector('p.font-mono')!.textContent!;

    await act(async () => store.lock());

    await until('Unlock your vault');
    assert.ok(!document.body.textContent!.includes(shown));
    await fill(['the second password']);
    await press('Unlock');
    await until('Your recovery code was hidden when the vault locked.');
  });
});
