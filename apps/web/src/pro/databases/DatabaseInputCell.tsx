'use client';

import { useEffect, useState } from 'react';
import { parseInput } from './parseInput';
import type { Field, Value } from './types';

export default function DatabaseInputCell({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: Value | undefined;
  onChange: (value: Value | null) => void;
}) {
  const stored = value === undefined ? '' : String(value);
  const [text, setText] = useState(stored);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText(stored);
    setInvalid(false);
  }, [stored]);

  const save = () => {
    if (text === stored) return setInvalid(false);
    const next = parseInput(field, text);
    if (next === undefined) return setInvalid(true);
    setInvalid(false);
    onChange(next);
  };

  return (
    <input
      type={field.type === 'date' ? 'date' : 'text'}
      inputMode={field.type === 'number' ? 'decimal' : undefined}
      aria-label={field.name}
      aria-invalid={invalid}
      dir="auto"
      value={text}
      className="h-8 w-full min-w-0 rounded-md bg-transparent px-2 outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:ring-2 aria-invalid:ring-destructive"
      onChange={(event) => setText(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') save();
        if (event.key === 'Escape') setText(stored);
      }}
    />
  );
}
