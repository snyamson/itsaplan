import { useTranslations } from 'next-intl';

const FIGURES = ['open', 'inProgress', 'overdue', 'created', 'closed'] as const;

export interface CompareRow {
  key: string;
  name: string;
  open: number;
  inProgress: number;
  overdue: number;
  created: number;
  closed: number;
}

// One row per team or project, its figures in columns.
export default function CompareTable({ label, rows }: { label: string; rows: CompareRow[] }) {
  const t = useTranslations('pro.reports');
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="px-3 py-2 text-start font-medium">
              {label}
            </th>
            {FIGURES.map((figure) => (
              <th key={figure} scope="col" className="px-3 py-2 text-end font-medium">
                {t(figure)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((row) => (
            <tr key={row.key}>
              <th
                scope="row"
                dir="auto"
                className="max-w-64 truncate px-3 py-2 text-start font-medium"
              >
                {row.name}
              </th>
              {FIGURES.map((figure) => (
                <td key={figure} className="px-3 py-2 text-end text-muted-foreground tabular-nums">
                  {row[figure]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
