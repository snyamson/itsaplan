import { describe, expect, it } from 'bun:test';
import { documentJsonToMarkdown } from '../../markdown-export';

const text = (value: string, marks: { type: string; attrs?: Record<string, unknown> }[] = []) => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});
const paragraph = (...content: object[]) => ({ type: 'paragraph', content });
const doc = (...content: object[]) => documentJsonToMarkdown({ type: 'doc', content });

describe('documentJsonToMarkdown', () => {
  it('writes headings, marks and links', () => {
    expect(
      doc(
        { type: 'heading', attrs: { level: 2 }, content: [text('Title')] },
        paragraph(
          text('a '),
          text('b', [{ type: 'bold' }]),
          text(' '),
          text('c', [{ type: 'italic' }]),
          text(' '),
          text('d', [{ type: 'link', attrs: { href: 'https://x.y/a b' } }]),
        ),
      ),
    ).toBe('## Title\n\na **b** *c* [d](https://x.y/a%20b)');
  });

  it('writes nested and task lists', () => {
    const item = (...content: object[]) => ({ type: 'listItem', content });
    expect(
      doc({
        type: 'bulletList',
        content: [
          item(paragraph(text('one')), {
            type: 'orderedList',
            attrs: { start: 3 },
            content: [item(paragraph(text('deep')))],
          }),
        ],
      }),
    ).toBe('- one\n\n  3. deep');
    expect(
      doc({
        type: 'taskList',
        content: [
          { type: 'taskItem', attrs: { checked: true }, content: [paragraph(text('done'))] },
          { type: 'taskItem', attrs: { checked: false }, content: [paragraph(text('todo'))] },
        ],
      }),
    ).toBe('- [x] done\n- [ ] todo');
  });

  it('writes code, tables and images', () => {
    expect(
      doc(
        { type: 'codeBlock', attrs: { language: 'ts' }, content: [text('a ``` b')] },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                { type: 'tableHeader', content: [paragraph(text('H'))] },
                { type: 'tableHeader', content: [paragraph(text('I'))] },
              ],
            },
            {
              type: 'tableRow',
              content: [{ type: 'tableCell', content: [paragraph(text('a|b'))] }],
            },
          ],
        },
        { type: 'image', attrs: { src: '/media/a (1).png', alt: 'pic' } },
      ),
    ).toBe(
      '````ts\na ``` b\n````\n\n| H | I |\n| --- | --- |\n| a\\|b |  |\n\n![pic](/media/a%20%281%29.png)',
    );
  });

  it('keeps typed markup and HTML as text', () => {
    expect(doc(paragraph(text('<!-- x --> <b>y</b> *z* [l](u) `c` _e_ ~s~ \\')))).toBe(
      '\\<!-- x --\\> \\<b\\>y\\</b\\> \\*z\\* \\[l\\](u) \\`c\\` \\_e\\_ \\~s\\~ \\\\',
    );
  });

  it('escapes attributes of embedded media', () => {
    expect(doc({ type: 'embed', attrs: { src: 'https://x.y/"><script>' } })).toBe(
      '<div data-type="embed" data-src="https://x.y/&quot;>&lt;script>"></div>',
    );
  });

  it('writes a page with no content as an empty string', () => {
    expect(documentJsonToMarkdown({ type: 'doc' })).toBe('');
  });
});
