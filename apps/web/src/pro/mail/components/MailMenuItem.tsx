import type { ReactNode } from 'react';
import { Check } from 'lucide-react';

export default function MailMenuItem({
  checked,
  onSelect,
  children,
}: {
  checked?: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start text-sm hover:bg-accent"
      onClick={onSelect}
    >
      <span className="size-4 shrink-0">{checked && <Check aria-hidden className="size-4" />}</span>
      {children}
    </button>
  );
}
