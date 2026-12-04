'use client';

import { DndContext, DragOverlay } from '@dnd-kit/core';
import { useTranslations } from 'next-intl';
import { createPortal } from 'react-dom';
import DatabaseDraggable from './DatabaseDraggable';
import DatabaseDropZone from './DatabaseDropZone';
import DatabaseNeedsColumn from './DatabaseNeedsColumn';
import DatabaseRowSummary from './DatabaseRowSummary';
import type { DatabaseChange } from './databases.service';
import type { Field, Row, ViewConfig } from './types';
import { useDatabaseDrag } from './useDatabaseDrag';
import { GROUPABLE, groupRows } from './viewData';

const SHOWN = 50;

export default function DatabaseKanban({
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
  const field = fields.find(
    (found) => found.id === config.groupFieldId && GROUPABLE.includes(found.type),
  );
  const groups = field ? groupRows(rows, field, members) : [];
  const drag = useDatabaseDrag((rowId, target) => {
    const group = groups[Number(target)];
    if (field && group && !group.rows.some((row) => row.id === rowId)) {
      onChange?.({ kind: 'cell', rowId, fieldId: field.id, value: group.value });
    }
  });
  if (!field) return <DatabaseNeedsColumn />;
  const others = fields.filter((other) => other.id !== field.id);
  const dragged = rows.find((row) => row.id === drag.dragged);

  return (
    <DndContext {...drag.context}>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {groups.map((group, index) => (
          <DatabaseDropZone
            key={String(group.value)}
            id={String(index)}
            label={group.label || t('noValue')}
            className="w-60 shrink-0 rounded-lg bg-muted p-2"
          >
            <div className="mb-2 flex justify-between gap-2 text-xs font-medium">
              <span className="truncate">{group.label || t('noValue')}</span>
              <span className="text-muted-foreground">{group.rows.length}</span>
            </div>
            <div className="space-y-1.5">
              {group.rows.slice(0, SHOWN).map((row) => (
                <DatabaseDraggable
                  key={row.id}
                  rowId={row.id}
                  disabled={!onChange}
                  className="rounded-md bg-card p-2 shadow-xs"
                >
                  <DatabaseRowSummary fields={others} row={row} members={members} />
                </DatabaseDraggable>
              ))}
            </div>
            {group.rows.length > SHOWN && (
              <div className="mt-1 text-xs text-muted-foreground">+{group.rows.length - SHOWN}</div>
            )}
          </DatabaseDropZone>
        ))}
      </div>
      {dragged &&
        createPortal(
          <DragOverlay>
            <div className="rounded-md bg-card p-2 shadow-md">
              <DatabaseRowSummary fields={others} row={dragged} members={members} />
            </div>
          </DragOverlay>,
          document.body,
        )}
    </DndContext>
  );
}
