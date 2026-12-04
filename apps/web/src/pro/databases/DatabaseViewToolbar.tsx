'use client';

import DatabaseFilterMenu from './DatabaseFilterMenu';
import DatabaseSortMenu from './DatabaseSortMenu';
import DatabaseViewSettings from './DatabaseViewSettings';
import type { DatabaseChange } from './databases.service';
import type { Field, View, ViewConfig } from './types';

export default function DatabaseViewToolbar({
  fields,
  view,
  onChange,
  onDeleted,
}: {
  fields: Field[];
  view: View;
  onChange: (change: DatabaseChange) => void;
  onDeleted: () => void;
}) {
  const config = (next: ViewConfig) => onChange({ kind: 'view', viewId: view.id, config: next });

  return (
    <div className="flex items-center gap-1">
      <DatabaseFilterMenu
        fields={fields}
        filters={view.config.filters ?? []}
        onChange={(filters) => config({ ...view.config, filters })}
      />
      <DatabaseSortMenu
        fields={fields}
        sorts={view.config.sorts ?? []}
        onChange={(sorts) => config({ ...view.config, sorts })}
      />
      <DatabaseViewSettings
        fields={fields}
        view={view}
        onRename={(name) => onChange({ kind: 'view', viewId: view.id, name })}
        onConfig={config}
        onDelete={() => {
          onChange({ kind: 'removeView', viewId: view.id });
          onDeleted();
        }}
      />
    </div>
  );
}
