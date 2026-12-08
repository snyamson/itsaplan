import { HttpError } from '#shared/lib';

export const MAX_FIELDS = 10;
export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type FieldType = 'text' | 'long' | 'choice' | 'checkbox';

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
}

export interface Answer {
  label: string;
  type: FieldType;
  value: string;
}

export function assertFields(fields: FormField[]): void {
  if (new Set(fields.map((field) => field.id)).size !== fields.length)
    throw new HttpError(400, 'Two questions have the same id');
  for (const field of fields)
    if (field.type === 'choice' && !field.options?.length)
      throw new HttpError(400, `"${field.label}" needs at least one choice`);
}

// The answers a sender gave, checked against the questions the form asks now. A checkbox
// answers 'true' or nothing.
export function readAnswers(fields: FormField[], raw: string): Answer[] {
  let given: unknown;
  try {
    given = JSON.parse(raw || '{}');
  } catch {
    throw new HttpError(400, 'The answers are not readable');
  }
  if (!given || typeof given !== 'object' || Array.isArray(given))
    throw new HttpError(400, 'The answers are not readable');
  const values = given as Record<string, unknown>;
  if (Object.keys(values).some((id) => !fields.some((field) => field.id === id)))
    throw new HttpError(400, 'There is an answer to a question this form does not ask');

  const answers: Answer[] = [];
  for (const field of fields) {
    const value = Object.hasOwn(values, field.id) ? values[field.id] : '';
    if (typeof value !== 'string') throw new HttpError(400, `"${field.label}" is not text`);
    const text = value.trim();
    const wrong =
      (field.required && !text) ||
      (text !== '' && field.type === 'checkbox' && text !== 'true') ||
      (text !== '' && field.type === 'choice' && !field.options!.includes(text)) ||
      text.length > (field.type === 'long' ? 5000 : 500);
    if (wrong) throw new HttpError(400, `"${field.label}" is missing or not accepted`);
    if (text) answers.push({ label: field.label, type: field.type, value: text });
  }
  return answers;
}

// A stranger's text as markdown that shows it as written: no images that load from their
// server, no links under other words, no markup.
export function asPlainMarkdown(text: string): string {
  // The addresses are the odd parts of the split, left as written so they still open.
  return text
    .split(/(https?:\/\/[^\s[\]()<>`\\]+)/)
    .map((part, index) =>
      index % 2 ? part : part.replace(/[\\`*_[\]!#|~>]/g, '\\$&').replace(/</g, '&lt;'),
    )
    .join('');
}

export function requestMarkdown(request: { message: string; answers: unknown }): string {
  const parts = [asPlainMarkdown(request.message)];
  for (const answer of request.answers as Answer[]) {
    const value = answer.type === 'checkbox' ? '✓' : asPlainMarkdown(answer.value);
    parts.push(`**${asPlainMarkdown(answer.label)}**\n\n${value}`);
  }
  return parts.join('\n\n');
}

const SIGNATURES: [string, number[], number?][] = [
  ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/gif', [0x47, 0x49, 0x46, 0x38]],
  ['image/webp', [0x57, 0x45, 0x42, 0x50], 8],
  ['application/pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]],
];

// The type a file's own bytes say it is: what the sender calls it is not taken.
export function fileType(bytes: Uint8Array): string | null {
  const found = SIGNATURES.find(([, signature, at = 0]) =>
    signature.every((byte, index) => bytes[at + index] === byte),
  );
  return found?.[0] ?? null;
}
