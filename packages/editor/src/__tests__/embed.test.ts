import { describe, expect, it } from 'bun:test';
import { embedSrc, isEmbedSrc } from '../rules';

describe('embedSrc', () => {
  it('turns a link from an allowed site into its frame address', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
    ])
      expect(embedSrc(link)).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(embedSrc('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
    expect(embedSrc('https://www.loom.com/share/0123456789abcdef0123456789abcdef')).toBe(
      'https://www.loom.com/embed/0123456789abcdef0123456789abcdef',
    );
  });

  it('refuses every other address', () => {
    for (const link of [
      'http://youtu.be/dQw4w9WgXcQ',
      'https://evil.example/embed/dQw4w9WgXcQ',
      'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
      'https://user@youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ"onload="x',
      'javascript:alert(1)',
      'not a link',
    ])
      expect(embedSrc(link)).toBeNull();
    expect(isEmbedSrc('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1')).toBe(false);
  });
});
