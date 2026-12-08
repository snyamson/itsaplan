'use client';

import { Button } from '@/components/ui/button';

export default function ScheduleFilterChips<T extends string | number>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (selected: T[]) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="me-1 w-20 text-xs text-muted-foreground">{label}</span>
      {options.map((option) => {
        const on = selected.includes(option.value);
        return (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={on ? 'default' : 'outline'}
            aria-pressed={on}
            className="h-7 px-2.5 text-xs"
            onClick={() =>
              onChange(
                on ? selected.filter((one) => one !== option.value) : [...selected, option.value],
              )
            }
          >
            <span dir="auto">{option.label}</span>
          </Button>
        );
      })}
    </div>
  );
}
