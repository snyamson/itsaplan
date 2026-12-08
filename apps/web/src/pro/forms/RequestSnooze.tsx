'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Decision } from './forms.service';

const TIMES = [
  ['tomorrow', 1],
  ['nextWeek', 7],
  ['nextMonth', 30],
] as const;

export default function RequestSnooze({
  snoozedUntil,
  onSnooze,
}: {
  snoozedUntil: string | null;
  onSnooze: (decision: Decision) => void;
}) {
  const t = useTranslations('pro.forms');
  const dock = useTranslations('sections.previews.forms.dock');
  const snooze = (until: string | null) => onSnooze({ action: 'snooze', until });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="outline">
          {dock('snooze')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {TIMES.map(([label, days]) => (
          <DropdownMenuItem
            key={label}
            onSelect={() => snooze(new Date(Date.now() + days * 86_400_000).toISOString())}
          >
            {t(label)}
          </DropdownMenuItem>
        ))}
        {snoozedUntil && (
          <DropdownMenuItem onSelect={() => snooze(null)}>{t('wake')}</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
