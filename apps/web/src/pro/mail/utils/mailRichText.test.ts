import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { safeStyle } from './mailRichText';

describe('the styles a pasted signature may keep', () => {
  it('keeps colours, sizes, fonts, spacing, borders and alignment', () => {
    const style =
      'color:#043c3c; font-size:20px; font-family:Arial, sans-serif; border-left:3px solid #f5b970; padding:0 16px 0 0; vertical-align:top; border-radius:16px';
    assert.equal(
      safeStyle(style),
      'color:#043c3c;font-size:20px;font-family:Arial, sans-serif;border-left:3px solid #f5b970;padding:0 16px 0 0;vertical-align:top;border-radius:16px',
    );
  });

  it('drops what could load or run something, or move the signature out of its place', () => {
    assert.equal(safeStyle('background:url(https://x.test/a.png);color:red'), 'color:red');
    assert.equal(safeStyle('color:red;position:fixed;top:0'), 'color:red');
    assert.equal(safeStyle('width:expression(alert(1))'), null);
    assert.equal(safeStyle('color:red;behavior:url(x.htc)'), 'color:red');
    assert.equal(safeStyle('font-family:"a\\"b"'), null);
    assert.equal(safeStyle('color:</style><script>'), null);
  });

  it('has nothing when nothing is left', () => {
    assert.equal(safeStyle(null), null);
    assert.equal(safeStyle(''), null);
    assert.equal(safeStyle('position:absolute'), null);
    assert.equal(safeStyle('x'.repeat(2000)), null);
  });
});
