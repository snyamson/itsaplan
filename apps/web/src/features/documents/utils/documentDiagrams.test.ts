import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { drawDiagram } from './documentDiagrams';
import { drawStaticBlocks } from './documentStaticBlocks';

describe('drawDiagram', () => {
  it('draws Graphviz and drops links, images and script addresses', async () => {
    const svg = await drawDiagram(
      'graphviz',
      'digraph { a [URL="javascript:alert(1)", label="Farm"]; b [image="https://x.test/p.png"]; a -> b }',
    );
    assert.match(svg, /<svg/);
    assert.match(svg, /Farm/);
    assert.doesNotMatch(svg, /javascript:|<a[\s>]|<image|<script/i);
  });

  it('rejects a source Graphviz cannot read', async () => {
    await assert.rejects(drawDiagram('graphviz', 'digraph {'));
  });
});

describe('drawStaticBlocks', () => {
  const original = globalThis.DOMParser;
  before(() => {
    globalThis.DOMParser = new JSDOM('').window.DOMParser;
  });
  after(() => {
    globalThis.DOMParser = original;
  });

  it('writes a Graphviz block of an exported page as a drawing', async () => {
    const html = await drawStaticBlocks(
      '<pre><code class="language-graphviz">digraph { a -> b }</code></pre>',
    );
    assert.match(html, /<svg/);
    assert.doesNotMatch(html, /language-graphviz/);
  });
});
