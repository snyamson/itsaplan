'use client';

import { ArrowUpDown, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import DatabaseSelect from './DatabaseSelect';
import type { Field, Sort } from './types';

export default function DatabaseSortMenu({
  fields,
  sorts,
  onChange,
}: {
  fields: Field[];
  sorts: Sort[];
  onChange: (sorts: Sort[]) => void;
}) {
  const t = useTranslations('pro.databases');
  const set = (index: number, patch: Partial<Sort>) =>
    onChange(sorts.map((sort, i) => (i === index ? { ...sort, ...patch } : sort)));

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          <ArrowUpDown />
          {t('sort')}
          {sorts.length > 0 && ` ${sorts.length}`}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-2">
        {sorts.map((sort, index) => (
          <div key={index} className="flex items-center gap-1">
            <DatabaseSelect
              label={t('column')}
              value={String(sort.fieldId)}
              options={fields.map((field) => ({ value: String(field.id), label: field.name }))}
              onChange={(value) => set(index, { fieldId: Number(value) })}
            />
            <DatabaseSelect
              label={t('sort')}
              value={sort.direction}
              options={[
                { value: 'asc', label: t('ascending') },
                { value: 'desc', label: t('descending') },
              ]}
              onChange={(value) => set(index, { direction: value as Sort['direction'] })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('remove')}
              onClick={() => onChange(sorts.filter((_, i) => i !== index))}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={sorts.length >= 5}
          onClick={() => onChange([...sorts, { fieldId: fields[0]!.id, direction: 'asc' }])}
        >
          {t('addSort')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
