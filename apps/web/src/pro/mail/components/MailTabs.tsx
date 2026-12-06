import type { KeyboardEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// A row of tabs over one panel. The arrow keys move between tabs.
export default function MailTabs({
  label,
  tabs,
  value,
  onChange,
  children,
}: {
  label: string;
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
  children: ReactNode;
}) {
  const move = (event: KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    onChange(next.id);
    document.getElementById(`mail-tab-${next.id}`)?.focus();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        role="tablist"
        aria-label={label}
        className="flex shrink-0 gap-1 overflow-x-auto border-b px-4"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              id={`mail-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="mail-tab-panel"
              tabIndex={selected ? 0 : -1}
              className={cn(
                '-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                selected
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => move(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        id="mail-tab-panel"
        role="tabpanel"
        aria-labelledby={`mail-tab-${value}`}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div className="mx-auto max-w-3xl space-y-8 p-6">{children}</div>
      </div>
    </div>
  );
}
