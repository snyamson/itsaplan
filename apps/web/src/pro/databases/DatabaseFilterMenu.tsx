'use client';

import { Filter as FilterIcon, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import DatabaseSelect from './DatabaseSelect';
import { FILTER_OPS, type Field, type Filter, type FilterOp } from './types';

export default function DatabaseFilterMenu({
  fields,
  filters,
  onChange,
}: {
  fields: Field[];
  filters: Filter[];
  onChange: (filters: Filter[]) => void;
}) {
  const t = useTranslations('pro.databases');
  const set = (index: number, patch: Partial<Filter>) =>
    onChange(filters.map((filter, i) => (i === index ? { ...filter, ...patch } : filter)));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          <FilterIcon />
          {t('filter')}
          {filters.length > 0 && ` ${filters.length}`}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 space-y-2">
        {filters.map((filter, index) => (
          <div key={index} className="flex items-center gap-1">
            <DatabaseSelect
              label={t('column')}
              value={String(filter.fieldId)}
              options={fields.map((field) => ({ value: String(field.id), label: field.name }))}
              onChange={(value) => set(index, { fieldId: Number(value) })}
            />
            <DatabaseSelect
              label={t('condition')}
              value={filter.op}
              options={FILTER_OPS.map((op) => ({ value: op, label: t(`ops.${op}`) }))}
              onChange={(value) => set(index, { op: value as FilterOp })}
            />
            {filter.op !== 'empty' && filter.op !== 'not_empty' && (
              <Input
                defaultValue={filter.value ?? ''}
                maxLength={200}
                aria-label={t('value')}
                placeholder={t('value')}
                className="h-8 w-28"
                onBlur={(event) => {
                  if (event.target.value !== (filter.value ?? '')) {
                    set(index, { value: event.target.value });
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur();
                }}
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('remove')}
              onClick={() => onChange(filters.filter((_, i) => i !== index))}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={filters.length >= 10}
          onClick={() => onChange([...filters, { fieldId: fields[0]!.id, op: 'contains' }])}
        >
          {t('addFilter')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
