'use client';

import { useState } from 'react';
import DatabasePager from './DatabasePager';
import DatabaseRowSummary from './DatabaseRowSummary';
import { PAGE_SIZE, type Field, type Row } from './types';

export default function DatabaseCards({
  fields,
  rows,
  members,
}: {
  fields: Field[];
  rows: Row[];
  members: Map<string, string> | null;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = Math.min(page, pages - 1);

  return (
    <div className="space-y-1">
      <div role="list" className="grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2">
        {rows.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE).map((row) => (
          <div role="listitem" key={row.id} className="rounded-lg bg-muted p-3">
            <DatabaseRowSummary fields={fields} row={row} members={members} />
          </div>
        ))}
      </div>
      {pages > 1 && <DatabasePager page={shown} pages={pages} onChange={setPage} />}
    </div>
  );
}
