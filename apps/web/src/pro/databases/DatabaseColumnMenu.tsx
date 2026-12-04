'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import type { DatabaseChange } from './databases.service';
import type { Field } from './types';

export default function DatabaseColumnMenu({
  field,
  removable,
  onChange,
}: {
  field: Field;
  removable: boolean;
  onChange: (change: DatabaseChange) => void;
}) {
  const t = useTranslations('pro.databases');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [options, setOptions] = useState('');
  const chooses = field.type === 'select' || field.type === 'multi_select';

  const toggle = (next: boolean) => {
    if (next) {
      setName(field.name);
      setOptions(field.options.map((option) => option.name).join('\n'));
    }
    setOpen(next);
  };
  const save = () => {
    const known = new Map(field.options.map((option) => [option.name, option.id]));
    const lines = options
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    onChange({
      kind: 'field',
      fieldId: field.id,
      name: name.trim() || field.name,
      options: chooses
        ? lines.map((line) => ({ id: known.get(line), name: line.slice(0, 100) }))
        : undefined,
    });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger className="flex items-center gap-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {field.name}
        <ChevronDown className="size-3 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-2">
        <Input
          value={name}
          maxLength={100}
          aria-label={t('columnName')}
          onChange={(event) => setName(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">{t(`types.${field.type}`)}</p>
        {chooses && (
          <Textarea
            value={options}
            rows={4}
            aria-label={t('options')}
            placeholder={t('options')}
            onChange={(event) => setOptions(event.target.value)}
          />
        )}
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!removable}
            className="text-destructive"
            onClick={() => {
              onChange({ kind: 'removeField', fieldId: field.id });
              setOpen(false);
            }}
          >
            {t('deleteColumn')}
          </Button>
          <Button type="button" size="sm" onClick={save}>
            {t('save')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
