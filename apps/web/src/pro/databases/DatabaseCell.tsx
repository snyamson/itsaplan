'use client';

import { Checkbox } from '@/components/ui/checkbox';
import DatabaseChoiceCell from './DatabaseChoiceCell';
import DatabaseInputCell from './DatabaseInputCell';
import { formatValue } from './formatValue';
import type { Field, Value } from './types';

export default function DatabaseCell({
  field,
  value,
  members,
  onChange,
}: {
  field: Field;
  value: Value | undefined;
  members: Map<string, string> | null;
  onChange?: (value: Value | null) => void;
}) {
  if (field.type === 'checkbox') {
    return (
      <div className="flex h-8 items-center px-2">
        {onChange ? (
          <Checkbox
            aria-label={field.name}
            checked={value === true}
            onCheckedChange={(checked) => onChange(checked === true)}
          />
        ) : (
          formatValue(field, value, members)
        )}
      </div>
    );
  }
  if (!onChange) {
    return (
      <span className="block min-h-8 px-2 py-1.5 break-words" dir="auto">
        {field.type === 'url' && value ? (
          <a href={String(value)} target="_blank" rel="noopener noreferrer">
            {String(value)}
          </a>
        ) : (
          formatValue(field, value, members)
        )}
      </span>
    );
  }
  if (field.type === 'select' || field.type === 'multi_select' || field.type === 'member') {
    return <DatabaseChoiceCell field={field} value={value} members={members} onChange={onChange} />;
  }
  return <DatabaseInputCell field={field} value={value} onChange={onChange} />;
}
