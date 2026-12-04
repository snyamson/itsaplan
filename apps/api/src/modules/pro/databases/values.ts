import { isSafeLinkHref } from '@repo/editor';
import { HttpError } from '#shared/lib';

export type Option = { id: string; name: string };
export type CellValue = string | string[] | number | boolean;

const MAX_TEXT = 10_000;

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function fits(
  field: { type: string; options: Option[] },
  input: unknown,
  memberIds: Set<string>,
): CellValue | undefined {
  const isOption = (id: unknown) => field.options.some((option) => option.id === id);
  const text = typeof input === 'string' ? input : undefined;
  switch (field.type) {
    case 'text':
      return text !== undefined && text.length <= MAX_TEXT ? text : undefined;
    case 'number':
      return typeof input === 'number' && Number.isFinite(input) ? input : undefined;
    case 'checkbox':
      return typeof input === 'boolean' ? input : undefined;
    case 'date':
      return text !== undefined && isDate(text) ? text : undefined;
    case 'url':
      return text !== undefined && /^https?:\/\//i.test(text) && isSafeLinkHref(text)
        ? text
        : undefined;
    case 'select':
      return text !== undefined && isOption(text) ? text : undefined;
    case 'multi_select':
      return Array.isArray(input) && input.every(isOption)
        ? [...new Set(input as string[])]
        : undefined;
    case 'member':
      return text !== undefined && memberIds.has(text) ? text : undefined;
    default:
      return undefined;
  }
}

// A cell as it is stored, or null for an empty one.
export function parseValue(
  field: { type: string; options: Option[] },
  input: unknown,
  memberIds: Set<string>,
): CellValue | null {
  if (input === null || input === '') return null;
  if (field.type === 'multi_select' && Array.isArray(input) && input.length === 0) return null;
  const value = fits(field, input, memberIds);
  if (value === undefined) {
    throw new HttpError(400, `That value does not fit a ${field.type.replace('_', ' ')} column`);
  }
  return value;
}
