import { describe, expect, it } from 'bun:test';
import { parseValue } from '../../databases/values';

const members = new Set(['u1']);
const options = [{ id: 'a', name: 'A' }];
const parse = (type: string, input: unknown) => parseValue({ type, options }, input, members);

describe('parseValue', () => {
  it('accepts a value of each type', () => {
    expect(parse('text', 'x')).toBe('x');
    expect(parse('number', 1.5)).toBe(1.5);
    expect(parse('date', '2026-02-28')).toBe('2026-02-28');
    expect(parse('checkbox', false)).toBe(false);
    expect(parse('url', 'https://x.y/a')).toBe('https://x.y/a');
    expect(parse('select', 'a')).toBe('a');
    expect(parse('multi_select', ['a', 'a'])).toEqual(['a']);
    expect(parse('member', 'u1')).toBe('u1');
  });

  it('reads null, an empty string and an empty list as an empty cell', () => {
    for (const type of ['text', 'number', 'date', 'checkbox', 'url', 'select', 'member']) {
      expect(parse(type, null)).toBeNull();
      expect(parse(type, '')).toBeNull();
    }
    expect(parse('multi_select', [])).toBeNull();
  });

  it('refuses a value that does not fit', () => {
    const bad: [string, unknown][] = [
      ['text', 1],
      ['text', 'x'.repeat(10_001)],
      ['number', '12a'],
      ['number', Number.NaN],
      ['date', '2026-02-30'],
      ['date', '2026-2-3'],
      ['checkbox', 'yes'],
      ['url', 'javascript:alert(1)'],
      ['url', 'example.com'],
      ['select', 'z'],
      ['multi_select', ['z']],
      ['multi_select', 'a'],
      ['member', 'u2'],
    ];
    for (const [type, input] of bad) expect(() => parse(type, input), `${type} ${input}`).toThrow();
  });
});
