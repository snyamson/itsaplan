import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clearClipboard } from './clearClipboard';

describe('clearClipboard', () => {
  it('tries again when the page gets focus back', async () => {
    const previous = ['window', 'navigator'].map(
      (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
    );
    const page = new EventTarget();
    const written: string[] = [];
    let focused = false;
    const clipboard = {
      writeText: async (value: string) => {
        if (!focused) throw new Error('Document is not focused');
        written.push(value);
      },
    };
    Object.defineProperty(globalThis, 'window', { configurable: true, value: page });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard } });
    try {
      await clearClipboard();
      assert.deepEqual(written, []);
      focused = true;
      page.dispatchEvent(new Event('focus'));
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.deepEqual(written, ['']);
    } finally {
      for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    }
  });
});
