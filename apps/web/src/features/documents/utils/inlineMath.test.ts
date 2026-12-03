import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inlineMath } from './inlineMath';

const found = (text: string) => inlineMath(text).map((math) => math.source);

describe('inlineMath', () => {
  it('finds formulas between dollars', () => {
    assert.deepEqual(found('area $a^2$ and $b + c$.'), ['a^2', 'b + c']);
  });

  it('leaves money, escaped and unpaired dollars alone', () => {
    for (const text of ['$5 and $10', 'costs $5.', 'a \\$x\\$ b', '$ x $', '$$x$$', 'US$5 or US$6'])
      assert.deepEqual(found(text), [], text);
  });
});
