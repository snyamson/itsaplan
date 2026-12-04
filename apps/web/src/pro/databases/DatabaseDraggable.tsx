'use client';

import type { ReactNode } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { cn } from '@/lib/utils';

export default function DatabaseDraggable({
  rowId,
  disabled,
  className,
  children,
}: {
  rowId: number;
  disabled: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: rowId,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      {...(disabled ? {} : { ...attributes, ...listeners })}
      className={cn(className, !disabled && 'cursor-grab touch-none', isDragging && 'opacity-40')}
    >
      {children}
    </div>
  );
}
