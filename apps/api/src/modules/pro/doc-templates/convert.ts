import mammoth from 'mammoth';
import { pdfToMarkdown } from '#modules/chat-attachments/pdf';
import { documentJsonOf } from '#modules/documents/markdown';
import { HttpError } from '#shared/lib';

// mammoth still ships it, marked deprecated, with no type.
const toMarkdown = (
  mammoth as unknown as {
    convertToMarkdown: (input: { buffer: Buffer }) => Promise<{ value: string }>;
  }
).convertToMarkdown;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// The editor JSON of a page written in a file: Markdown or text as it is, a Word document and a
// PDF through the Markdown they are read as.
export async function contentOfFile(
  filename: string,
  bytes: Buffer,
): Promise<Record<string, unknown>> {
  if (bytes.length > MAX_FILE_BYTES) throw new HttpError(413, 'The file is too large');
  const name = filename.toLowerCase();
  let markdown: string;
  if (/\.(md|markdown|txt)$/.test(name)) markdown = bytes.toString('utf8');
  else if (name.endsWith('.pdf')) markdown = await pdfToMarkdown(bytes);
  else if (name.endsWith('.docx')) {
    try {
      ({ value: markdown } = await toMarkdown({ buffer: bytes }));
    } catch {
      throw new HttpError(400, 'The file is not a readable .docx document');
    }
  } else throw new HttpError(400, 'Use a .md, .docx or .pdf file');
  if (!markdown.trim()) throw new HttpError(400, 'The file holds no text');
  return documentJsonOf(markdown);
}
