import type { Field, Value } from './types';

// What was typed into a cell: its value, null to empty it, or undefined where it does not fit.
export function parseInput(field: Field, text: string): Value | null | undefined {
  const typed = text.trim();
  if (!typed) return null;
  if (field.type === 'number') {
    const number = Number(typed);
    return Number.isFinite(number) ? number : undefined;
  }
  if (field.type === 'url') return /^https?:\/\/\S+$/i.test(typed) ? typed : undefined;
  return text;
}
