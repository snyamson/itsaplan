import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { textToHtml } from './mailText';

describe('plain text as the start of a formatted message', () => {
  it('makes a paragraph of each line, keeps blank lines, and escapes what looks like markup', () => {
    assert.equal(
      textToHtml('Hi <there>\n\nBye & thanks'),
      '<p>Hi &lt;there&gt;</p><p></p><p>Bye &amp; thanks</p>',
    );
    assert.equal(textToHtml(''), '<p></p>');
  });
});
