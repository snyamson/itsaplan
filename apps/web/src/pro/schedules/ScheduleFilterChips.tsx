'use client';

import { useTranslations } from 'next-intl';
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
  const t = useTranslations('pro.agentAnalytics');
  // A label or type deleted since stays in the filter, and has to be turned off to save.
  const gone = selected
    .filter((value) => !options.some((option) => option.value === value))
    .map((value) => ({ value, label: t('deleted') }));
  const chips = [...options, ...gone];
  if (chips.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="me-1 w-20 text-xs text-muted-foreground">{label}</span>
      {chips.map((option) => {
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
