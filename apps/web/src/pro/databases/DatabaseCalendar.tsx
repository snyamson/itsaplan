'use client';

import { useState } from 'react';
import { DndContext } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import DatabaseDraggable from './DatabaseDraggable';
import DatabaseDropZone from './DatabaseDropZone';
import DatabaseNeedsColumn from './DatabaseNeedsColumn';
import { formatValue } from './formatValue';
import type { Field, Row, ViewConfig } from './types';
import type { DatabaseChange } from './databases.service';
import { useDatabaseDrag } from './useDatabaseDrag';
import { monthGrid } from './viewData';

export default function DatabaseCalendar({
  fields,
  rows,
  members,
  config,
  onChange,
}: {
  fields: Field[];
  rows: Row[];
  members: Map<string, string> | null;
  config: ViewConfig;
  onChange?: (change: DatabaseChange) => void;
}) {
  const t = useTranslations('pro.databases');
  const locale = useLocale();
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const drag = useDatabaseDrag((rowId, day) => {
    if (field) onChange?.({ kind: 'cell', rowId, fieldId: field.id, value: day });
  });
  const field = fields.find((found) => found.id === config.dateFieldId && found.type === 'date');
  if (!field) return <DatabaseNeedsColumn />;

  const byDay = new Map<string, Row[]>();
  let undated = 0;
  for (const row of rows) {
    const day = row.values[String(field.id)];
    if (typeof day !== 'string') undated += 1;
    else byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  const weeks = monthGrid(month.year, month.month);
  const prefix = `${month.year}-${String(month.month + 1).padStart(2, '0')}`;
  const title = fields[0]!;
  const move = (by: number) => {
    const next = new Date(month.year, month.month + by, 1);
    setMonth({ year: next.getFullYear(), month: next.getMonth() });
  };
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(date));

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1 text-sm font-medium">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('previousMonth')}
          onClick={() => move(-1)}
        >
          <ChevronLeft className="rtl:-scale-x-100" />
        </Button>
        {format(`${prefix}-01`, { month: 'long', year: 'numeric' })}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('nextMonth')}
          onClick={() => move(1)}
        >
          <ChevronRight className="rtl:-scale-x-100" />
        </Button>
      </div>
      <DndContext {...drag.context}>
        <div className="overflow-hidden rounded-lg border text-xs">
          <div className="grid grid-cols-7 bg-muted text-muted-foreground">
            {weeks[0]!.map((day) => (
              <span key={day} className="px-1.5 py-1">
                {format(day, { weekday: 'short' })}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0]} className="grid grid-cols-7 border-t">
              {week.map((day) => {
                const found = byDay.get(day) ?? [];
                return (
                  <DatabaseDropZone
                    key={day}
                    id={day}
                    className={cn(
                      'min-h-16 min-w-0 p-1',
                      !day.startsWith(prefix) && 'text-muted-foreground/60',
                    )}
                  >
                    <span>{Number(day.slice(8))}</span>
                    {found.slice(0, 3).map((row) => (
                      <DatabaseDraggable
                        key={row.id}
                        rowId={row.id}
                        disabled={!onChange}
                        className="mt-0.5 truncate rounded-sm bg-accent px-1 text-foreground"
                      >
                        {formatValue(title, row.values[String(title.id)], members) || '—'}
                      </DatabaseDraggable>
                    ))}
                    {found.length > 3 && <div>+{found.length - 3}</div>}
                  </DatabaseDropZone>
                );
              })}
            </div>
          ))}
        </div>
      </DndContext>
      {undated > 0 && (
        <p className="text-xs text-muted-foreground">{t('withoutDate', { count: undated })}</p>
      )}
    </div>
  );
}
