'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import DatabaseAddColumn from './DatabaseAddColumn';
import DatabaseCell from './DatabaseCell';
import DatabaseColumnMenu from './DatabaseColumnMenu';
import DatabasePager from './DatabasePager';
import type { DatabaseChange } from './databases.service';
import { PAGE_SIZE, type Field, type Row } from './types';

// Without onChange the table shows values only.
export default function DatabaseTable({
  fields,
  rows,
  members,
  onChange,
}: {
  fields: Field[];
  rows: Row[];
  members: Map<string, string> | null;
  onChange?: (change: DatabaseChange) => void;
}) {
  const t = useTranslations('pro.databases');
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = Math.min(page, pages - 1);

  return (
    <div className="space-y-1">
      <div className="overflow-x-auto rounded-lg border">
        <Table className="text-sm">
          <TableHeader>
            <TableRow>
              {fields.map((field) => (
                <TableHead key={field.id} className="min-w-36" dir="auto">
                  {onChange ? (
                    <DatabaseColumnMenu
                      field={field}
                      removable={fields.length > 1}
                      onChange={onChange}
                    />
                  ) : (
                    field.name
                  )}
                </TableHead>
              ))}
              {onChange && (
                <TableHead className="w-10">
                  <DatabaseAddColumn onChange={onChange} />
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE).map((row) => (
              <TableRow key={row.id} className="group/row">
                {fields.map((field) => (
                  <TableCell key={field.id} className="p-1 align-top">
                    <DatabaseCell
                      field={field}
                      value={row.values[String(field.id)]}
                      members={members}
                      onChange={
                        onChange
                          ? (value) =>
                              onChange({ kind: 'cell', rowId: row.id, fieldId: field.id, value })
                          : undefined
                      }
                    />
                  </TableCell>
                ))}
                {onChange && (
                  <TableCell className="p-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('deleteRow')}
                      className="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
                      onClick={() => onChange({ kind: 'removeRow', rowId: row.id })}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {rows.length === 0 && (
          <p className="px-3 py-3 text-sm text-muted-foreground">{t('empty')}</p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        {onChange ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onChange({ kind: 'addRow' })}
          >
            <Plus />
            {t('addRow')}
          </Button>
        ) : (
          <span />
        )}
        {pages > 1 && <DatabasePager page={shown} pages={pages} onChange={setPage} />}
      </div>
    </div>
  );
}
