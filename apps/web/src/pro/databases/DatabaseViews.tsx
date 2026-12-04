'use client';

import { useMemo } from 'react';
import DatabaseCalendar from './DatabaseCalendar';
import DatabaseCards from './DatabaseCards';
import DatabaseChart from './DatabaseChart';
import DatabaseKanban from './DatabaseKanban';
import DatabaseList from './DatabaseList';
import DatabaseTable from './DatabaseTable';
import type { DatabaseChange } from './databases.service';
import type { Field, Row, View } from './types';
import { applyView } from './viewData';

// The rows as the chosen view draws them; with no view, the plain table.
export default function DatabaseViews({
  fields,
  rows,
  view,
  members,
  onChange,
}: {
  fields: Field[];
  rows: Row[];
  view: View | undefined;
  members: Map<string, string> | null;
  onChange?: (change: DatabaseChange) => void;
}) {
  const shown = useMemo(
    () => (view ? applyView(rows, fields, view.config, members) : rows),
    [rows, fields, view, members],
  );
  const props = { fields, rows: shown, members };

  switch (view?.type) {
    case 'list':
      return <DatabaseList {...props} />;
    case 'cards':
      return <DatabaseCards {...props} />;
    case 'kanban':
      return <DatabaseKanban {...props} config={view.config} onChange={onChange} />;
    case 'calendar':
      return <DatabaseCalendar {...props} config={view.config} onChange={onChange} />;
    case 'chart':
      return <DatabaseChart {...props} config={view.config} />;
    default:
      return <DatabaseTable fields={fields} rows={shown} members={members} onChange={onChange} />;
  }
}
