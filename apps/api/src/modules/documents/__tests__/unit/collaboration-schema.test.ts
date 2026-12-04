import { describe, expect, it } from 'bun:test';
import { markdownToDocumentJson } from '@repo/editor/markdown';
import { JSDOM } from 'jsdom';
import { collaborationSchema } from '../../collaboration-schema';

// Live editing has a schema of its own. A block it lacks is refused, and the page never syncs.
describe('collaborationSchema', () => {
  const { window } = new JSDOM('');

  it('accepts every block a page can hold', () => {
    const json = markdownToDocumentJson(
      [
        '## Title',
        'text @alice **bold** [link](https://x.y)',
        '- a\n\n1. b\n\n- [ ] c',
        '> quote\n\n---\n\n```ts\nx\n```',
        '| a |\n| - |\n| b |',
        '![alt](https://x.y/a.png)',
        '<div data-type="callout"><p>note</p></div>',
        '<details><summary>More</summary><div data-type="detailsContent"><p>hidden</p></div></details>',
        '<div data-type="toc"></div>',
        '<div data-type="database" data-database-id="7"></div>',
        'x<sup>2</sup> H<sub>2</sub>O <kbd>Ctrl</kbd>',
        '<video src="https://x.y/a.mp4"></video>',
        '<audio src="https://x.y/a.mp3"></audio>',
        '<div data-type="tabs"><div data-type="tab" data-title="One"><p>a</p></div></div>',
        '<div data-type="embed" data-src="https://player.vimeo.com/video/1"></div>',
      ].join('\n\n'),
      window,
    );
    const types = JSON.stringify(json);
    for (const type of [
      'callout',
      'details',
      'detailsSummary',
      'tableOfContents',
      'embed',
      'video',
      'audio',
      'tab',
      'superscript',
      'kbd',
      'taskList',
    ])
      expect(types).toContain(`"type":"${type}"`);
    expect(() => collaborationSchema.nodeFromJSON(json).check()).not.toThrow();
  });
});
