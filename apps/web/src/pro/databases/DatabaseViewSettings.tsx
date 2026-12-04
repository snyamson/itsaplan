'use client';

import { Settings2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import DatabaseSelect from './DatabaseSelect';
import type { Field, View, ViewConfig } from './types';
import { GROUPABLE } from './viewData';

export default function DatabaseViewSettings({
  fields,
  view,
  onRename,
  onConfig,
  onDelete,
}: {
  fields: Field[];
  view: View;
  onRename: (name: string) => void;
  onConfig: (config: ViewConfig) => void;
  onDelete: () => void;
}) {
  const t = useTranslations('pro.databases');
  const column = (
    key: 'groupFieldId' | 'dateFieldId' | 'valueFieldId',
    label: string,
    types: string[] | null,
    none: string,
  ) => (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="w-20 shrink-0">{label}</span>
      <DatabaseSelect
        label={label}
        value={String(view.config[key] ?? '')}
        options={[
          { value: '', label: none },
          ...fields
            .filter((field) => !types || types.includes(field.type))
            .map((field) => ({ value: String(field.id), label: field.name })),
        ]}
        onChange={(value) => onConfig({ ...view.config, [key]: value ? Number(value) : undefined })}
      />
    </label>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t('viewSettings')}>
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-2">
        <Input
          key={view.id}
          defaultValue={view.name}
          maxLength={100}
          aria-label={t('viewName')}
          onBlur={(event) => {
            const name = event.target.value.trim();
            if (name && name !== view.name) onRename(name);
          }}
        />
        {view.type === 'kanban' && column('groupFieldId', t('groupBy'), GROUPABLE, '—')}
        {view.type === 'calendar' && column('dateFieldId', t('dateColumn'), ['date'], '—')}
        {view.type === 'chart' && (
          <>
            {column('groupFieldId', t('groupBy'), null, '—')}
            {column('valueFieldId', t('sumOf'), ['number'], t('countRows'))}
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-20 shrink-0">{t('chartType')}</span>
              <DatabaseSelect
                label={t('chartType')}
                value={view.config.chart ?? 'bar'}
                options={(['bar', 'line', 'pie'] as const).map((chart) => ({
                  value: chart,
                  label: t(`charts.${chart}`),
                }))}
                onChange={(value) =>
                  onConfig({ ...view.config, chart: value as ViewConfig['chart'] })
                }
              />
            </label>
          </>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive"
          onClick={onDelete}
        >
          {t('deleteView')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
