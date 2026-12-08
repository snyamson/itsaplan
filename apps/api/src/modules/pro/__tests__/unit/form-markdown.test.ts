import { describe, expect, it } from 'bun:test';
import { asPlainMarkdown } from '../../forms/fields';

describe('a sender written into an issue', () => {
  it('keeps addresses as written, so they still open', () => {
    const url = 'https://a-b.example/x_y_z?q=1';

    expect(asPlainMarkdown(`see ${url} *now*`)).toBe(`see ${url} \\*now\\*`);
  });

  it('shows markup instead of acting on it', () => {
    const written = asPlainMarkdown('<img src=x> ![p](http://x.test/p) [here](http://x.test)');

    expect(written).not.toContain('<img');
    expect(written).not.toContain('![');
    expect(written).not.toMatch(/[^\\]\]\(/);
  });
});
