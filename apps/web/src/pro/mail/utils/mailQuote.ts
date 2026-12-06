// A reply carries the message it answers. This tells what was written from what was quoted, so
// the quote can be folded away. Only a quote that ends the message is cut: answers written
// between quoted lines stay where they are.

const WROTE = /^on .+wrote:\s*$/i;

export function splitQuotedText(text: string): { main: string; quoted: string } {
  const lines = text.split('\n');
  let end = lines.length;
  while (end > 0 && !lines[end - 1]!.trim()) end -= 1;
  let start = end;
  while (start > 0 && lines[start - 1]!.trim().startsWith('>')) start -= 1;
  if (start === end) return { main: text, quoted: '' };
  if (start > 0 && WROTE.test(lines[start - 1]!.trim())) start -= 1;
  return {
    main: lines.slice(0, start).join('\n').trimEnd(),
    quoted: lines.slice(start, end).join('\n'),
  };
}

const QUOTES =
  'div.gmail_quote, blockquote.gmail_quote, blockquote[type="cite"], div.yahoo_quoted, #divRplyFwdMsg';

const blank = (node: Node) =>
  node.nodeType === 8 || (node.nodeType === 3 && !node.textContent?.trim());

// Nothing but a quote after this point, at any level up to the page itself.
function endsMessage(quote: Element, body: HTMLElement): boolean {
  for (let node: Node | null = quote; node && node !== body; node = node.parentNode) {
    for (let next = node.nextSibling; next; next = next.nextSibling) if (!blank(next)) return false;
  }
  return true;
}

export function splitQuotedHtml(
  html: string,
  parse: (html: string) => Document = (source) =>
    new DOMParser().parseFromString(source, 'text/html'),
): { main: string; quoted: string } {
  const { body } = parse(html);
  // Outlook puts the quoted message after a header block, so everything after it is quoted.
  const quote = Array.from(body.querySelectorAll(QUOTES)).find(
    (candidate) => candidate.id === 'divRplyFwdMsg' || endsMessage(candidate, body),
  );
  if (!quote) return { main: html, quoted: '' };
  const parts = [quote.outerHTML];
  if (quote.id === 'divRplyFwdMsg') {
    for (let next = quote.nextSibling; next; next = next.nextSibling) {
      parts.push(next.nodeType === 1 ? (next as Element).outerHTML : (next.textContent ?? ''));
    }
    while (quote.nextSibling) quote.nextSibling.remove();
  }
  quote.remove();
  return { main: body.innerHTML, quoted: parts.join('') };
}
