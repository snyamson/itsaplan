export type Bar = {
  key: string;
  label: string;
  value: number;
  text?: string;
  color?: string | null;
};

// Rows of a label, a bar as long as its value against the largest, and the value.
export default function BarList({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((bar) => bar.value), 1);
  return (
    <ul className="space-y-2.5">
      {bars.map((bar) => (
        <li key={bar.key} className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-3">
          <span className="truncate text-sm">{bar.label}</span>
          <span className="h-2 rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${(bar.value / max) * 100}%`, background: bar.color ?? undefined }}
            />
          </span>
          <span className="text-sm text-muted-foreground tabular-nums">
            {bar.text ?? bar.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
