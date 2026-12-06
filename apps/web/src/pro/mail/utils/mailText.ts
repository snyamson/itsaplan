import { escapeHtml } from './mailDocument';

// Plain text as the start of a formatted message: a paragraph for each line.
export function textToHtml(text: string): string {
  return text
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}
