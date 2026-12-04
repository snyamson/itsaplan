'use client';

import type { ReactNode } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';

export default function DatabaseDropZone({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      role={label ? 'group' : undefined}
      aria-label={label}
      className={cn(className, isOver && 'ring-2 ring-ring ring-inset')}
    >
      {children}
    </div>
  );
}
