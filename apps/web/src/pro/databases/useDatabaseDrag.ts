'use client';

import { useState } from 'react';
import {
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type DragEndEvent,
  type CollisionDetection,
  type DragStartEvent,
} from '@dnd-kit/core';

// The place under the pointer; a keyboard drag has no pointer, so overlap decides there.
const underPointer: CollisionDetection = (args) => {
  const hit = pointerWithin(args);
  return hit.length ? hit : rectIntersection(args);
};

// The row being dragged, and what to do with the place it is dropped on.
export function useDatabaseDrag(onDrop: (rowId: number, target: string) => void) {
  const [dragged, setDragged] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  return {
    dragged,
    context: {
      sensors,
      collisionDetection: underPointer,
      onDragStart: ({ active }: DragStartEvent) => setDragged(Number(active.id)),
      onDragCancel: () => setDragged(null),
      onDragEnd: ({ active, over }: DragEndEvent) => {
        setDragged(null);
        if (over) onDrop(Number(active.id), String(over.id));
      },
    },
  };
}
