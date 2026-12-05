import DOMPurify from 'isomorphic-dompurify';

const FORBID_TAGS = [
  'script',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'iframe',
  'frame',
  'object',
  'embed',
  'meta',
  'base',
  'link',
  'audio',
  'video',
  'source',
  'svg',
  'math',
];
const FORBID_ATTR = ['srcset', 'background', 'ping', 'action', 'formaction'];
const BASE_STYLE =
  'body{margin:0;padding:12px;font-family:system-ui,sans-serif;font-size:14px;line-height:1.5;' +
  'overflow-wrap:anywhere;color:#111;background:#fff}img{max-width:100%;height:auto}';

export interface MailDocumentOptions {
  // Whether pictures and styles from outside may load.
  showRemote: boolean;
  // The message's own pictures by their content id, as data addresses.
  inline: Record<string, string>;
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const withoutRemoteCss = (css: string) =>
  css.replace(/@import[^;]*;?/gi, '').replace(/url\s*\([^)]*\)/gi, 'none');

// A stranger's HTML, with nothing left that runs, submits or loads on its own.
export function sanitiseMail(html: string, { showRemote, inline }: MailDocumentOptions): string {
  const root = DOMPurify.sanitize(html, {
    FORBID_TAGS,
    FORBID_ATTR,
    FORCE_BODY: true,
    RETURN_DOM: true,
  }) as unknown as HTMLElement;
  for (const element of Array.from(root.querySelectorAll('*'))) {
    const tag = element.tagName.toLowerCase();
    if (tag === 'a') {
      const href = element.getAttribute('href') ?? '';
      if (!/^\s*(https?:|mailto:)/i.test(href)) element.removeAttribute('href');
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noopener noreferrer');
    }
    if (tag === 'img') {
      const src = element.getAttribute('src') ?? '';
      if (src.startsWith('cid:')) {
        const carried = inline[src.slice(4)];
        if (carried) element.setAttribute('src', carried);
        else element.removeAttribute('src');
      } else if (!src.startsWith('data:image/') && !(showRemote && /^https?:/i.test(src))) {
        element.removeAttribute('src');
      }
    }
    if (!showRemote) {
      const style = element.getAttribute('style');
      if (style) element.setAttribute('style', withoutRemoteCss(style));
      if (tag === 'style') element.textContent = withoutRemoteCss(element.textContent ?? '');
    }
  }
  return root.innerHTML;
}

// The frame's own policy is the barrier: even something the cleaning missed cannot run or
// call out.
function wrap(body: string, showRemote: boolean): string {
  const images = showRemote ? 'data: https:' : 'data:';
  const policy = `default-src 'none'; style-src 'unsafe-inline'; img-src ${images}`;
  return (
    `<!doctype html><html><head><meta charset="utf-8">` +
    `<meta http-equiv="Content-Security-Policy" content="${policy}">` +
    `<style>${BASE_STYLE}</style></head><body>${body}</body></html>`
  );
}

export function mailDocument(html: string, options: MailDocumentOptions): string {
  return wrap(sanitiseMail(html, options), options.showRemote);
}

export function textDocument(text: string): string {
  return wrap(
    `<pre style="white-space:pre-wrap;font:inherit;margin:0">${escapeHtml(text)}</pre>`,
    false,
  );
}

export function hasRemoteContent(html: string): boolean {
  return /(?:\ssrc|\sbackground)\s*=\s*["']?\s*https?:|url\(\s*["']?\s*https?:|@import/i.test(html);
}
