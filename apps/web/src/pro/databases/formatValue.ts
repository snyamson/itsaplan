import type { Field, Value } from './types';

// A cell as plain text. `members` maps user ids to names; null where the values are names
// already, as on a public page.
export function formatValue(
  field: Field,
  value: Value | undefined,
  members: Map<string, string> | null,
): string {
  if (value === undefined) return '';
  const option = (id: string) => field.options.find((found) => found.id === id)?.name ?? '';
  switch (field.type) {
    case 'checkbox':
      return value ? '✓' : '';
    case 'select':
      return option(String(value));
    case 'multi_select':
      return (value as string[]).map(option).filter(Boolean).join(', ');
    case 'member':
      return members ? (members.get(String(value)) ?? '') : String(value);
    default:
      return String(value);
  }
}
