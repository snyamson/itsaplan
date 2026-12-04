'use client';

import { formatValue } from './formatValue';
import type { Field, Row } from './types';

// A row as its title (the first column) over the other cells it has.
export default function DatabaseRowSummary({
  fields,
  row,
  members,
}: {
  fields: Field[];
  row: Row;
  members: Map<string, string> | null;
}) {
  const [title, ...others] = fields;

  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium" dir="auto">
        {(title && formatValue(title, row.values[String(title.id)], members)) || '—'}
      </p>
      <dl className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        {others.map((field) => {
          const text = formatValue(field, row.values[String(field.id)], members);
          if (!text) return null;
          return (
            <div key={field.id} className="flex gap-1">
              <dt>{field.name}:</dt>
              <dd className="max-w-60 truncate text-foreground" dir="auto">
                {text}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
