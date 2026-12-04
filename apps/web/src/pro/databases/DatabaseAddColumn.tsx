'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { DatabaseChange } from './databases.service';
import { FIELD_TYPES } from './types';

export default function DatabaseAddColumn({
  onChange,
}: {
  onChange: (change: DatabaseChange) => void;
}) {
  const t = useTranslations('pro.databases');

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('addColumn')}
        title={t('addColumn')}
        className="grid size-7 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Plus className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {FIELD_TYPES.map((type) => (
          <DropdownMenuItem
            key={type}
            onSelect={() => onChange({ kind: 'addField', name: t(`types.${type}`), type })}
          >
            {t(`types.${type}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
