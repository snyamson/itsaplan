'use client';

import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatValue } from './formatValue';
import type { Field, Value } from './types';

// A drop-down, a multi-select or a member.
export default function DatabaseChoiceCell({
  field,
  value,
  members,
  onChange,
}: {
  field: Field;
  value: Value | undefined;
  members: Map<string, string> | null;
  onChange: (value: Value | null) => void;
}) {
  const t = useTranslations('pro.databases');
  const choices =
    field.type === 'member'
      ? [...(members ?? [])].map(([id, name]) => ({ id, name }))
      : field.options;
  const chosen = Array.isArray(value) ? value : value === undefined ? [] : [String(value)];
  const multiple = field.type === 'multi_select';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={field.name}
        className="block min-h-8 w-full rounded-md px-2 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {formatValue(field, value, members)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-72 min-w-40 overflow-y-auto">
        {choices.length === 0 && <DropdownMenuItem disabled>{t('noOptions')}</DropdownMenuItem>}
        {choices.map((choice) => (
          <DropdownMenuCheckboxItem
            key={choice.id}
            checked={chosen.includes(choice.id)}
            onSelect={multiple ? (event) => event.preventDefault() : undefined}
            onCheckedChange={(checked) => {
              if (!multiple) return onChange(checked ? choice.id : null);
              onChange(checked ? [...chosen, choice.id] : chosen.filter((id) => id !== choice.id));
            }}
          >
            {choice.name}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
