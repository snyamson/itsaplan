'use client';

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// A button that opens a short list above it. It closes on a choice, on Escape and on a press
// anywhere else.
export default function MailMenu({
  label,
  icon,
  active = false,
  disabled = false,
  variant = 'ghost',
  placement = 'up',
  align = 'start',
  className,
  children,
}: {
  label: string;
  icon: ReactNode;
  active?: boolean;
  disabled?: boolean;
  variant?: ComponentProps<typeof Button>['variant'];
  // Which side of the button the list opens on.
  placement?: 'up' | 'down';
  // Which edge of the button the list lines up with.
  align?: 'start' | 'end';
  className?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <Button
        type="button"
        size="icon"
        variant={variant}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        className={cn(active && 'text-primary', className)}
        onClick={() => setOpen(!open)}
      >
        {icon}
      </Button>
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute z-50 min-w-52 rounded-md border bg-popover p-1 text-popover-foreground shadow-md',
            align === 'start' ? 'start-0' : 'end-0',
            placement === 'up' ? 'bottom-full mb-1' : 'top-full mt-1',
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
