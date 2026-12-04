'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { VIEW_TYPES, type View, type ViewType } from './types';

export default function DatabaseViewTabs({
  views,
  activeId,
  onSelect,
  onAdd,
}: {
  views: View[];
  activeId: number | null;
  onSelect: (viewId: number | null) => void;
  onAdd?: (type: ViewType) => void;
}) {
  const t = useTranslations('pro.databases');
  const tab = (id: number | null, label: string) => (
    <button
      key={String(id)}
      type="button"
      aria-pressed={activeId === id}
      className={cn(
        'h-7 rounded-md px-2.5 text-xs text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
        activeId === id && 'bg-secondary font-medium text-foreground',
      )}
      onClick={() => onSelect(id)}
    >
      {label}
    </button>
  );
  if (views.length === 0 && !onAdd) return null;

  return (
    <div className="flex flex-wrap items-center gap-1">
      {tab(null, t('allRows'))}
      {views.map((view) => tab(view.id, view.name))}
      {onAdd && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t('addView')}
            title={t('addView')}
            className="grid size-7 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {VIEW_TYPES.map((type) => (
              <DropdownMenuItem key={type} onSelect={() => onAdd(type)}>
                {t(`viewTypes.${type}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
