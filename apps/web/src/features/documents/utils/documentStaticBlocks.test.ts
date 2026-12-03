import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { drawStaticBlocks } from './documentStaticBlocks';

describe('drawStaticBlocks', () => {
  const { window } = new JSDOM('<!doctype html>');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'DOMParser');
  before(() =>
    Object.defineProperty(globalThis, 'DOMParser', {
      configurable: true,
      value: window.DOMParser,
    }),
  );
  after(() => {
    if (original) Object.defineProperty(globalThis, 'DOMParser', original);
    else Reflect.deleteProperty(globalThis, 'DOMParser');
  });

  it('fills the table of contents and writes formulas as MathML', async () => {
    const html = await drawStaticBlocks(
      '<h2>Plots</h2><div data-type="toc"></div><p>area $a^2$, $5 and <code>$x$</code></p>' +
        '<pre><code class="language-math">E = mc^2</code></pre>',
    );
    assert.match(html, /<h2 id="section-1">/);
    assert.match(html, /<a href="#section-1">Plots<\/a>/);
    assert.equal(html.match(/<math/g)?.length, 2);
    assert.match(html, /\$5 and <code>\$x\$<\/code>/);
  });

  it('leaves a page without such blocks as it is', async () => {
    assert.equal(await drawStaticBlocks('<p>plain</p>'), '<p>plain</p>');
  });
});
